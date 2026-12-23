import { BadRequestError, NotFoundError } from '../../shared/errors.js';
import { calculateWholeMilestones } from '../../shared/currency.js';
import type {
  CampaignEngagementAggregateEntity,
  CampaignLedgerEntity,
  RewardStatus,
  RewardTransactionEntity,
  UserWalletEntity,
} from '../../shared/types.js';
import { db, newId, type MemoryStoreState } from '../../store/memoryStore.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';
import { ensureUserWallet } from '../auth/auth.service.js';
import { createNotification } from '../notifications/notifications.service.js';

export function recomputeWalletFromRewards(state: MemoryStoreState, userId: string): UserWalletEntity {
  const existing = state.userWallets.get(userId) ?? ensureUserWallet(userId);
  const rewards = [...state.rewardTransactions.values()].filter((r) => r.userId === userId);
  const withdrawals = [...state.withdrawals.values()].filter((w) => w.userId === userId);

  let estimatedPaise = 0;
  let pendingReviewPaise = 0;
  let approvedAndAvailableTotalPaise = 0;
  let rejectedOrReversedPaise = 0;

  for (const r of rewards) {
    if (r.status === 'estimated') estimatedPaise += r.amountPaise;
    else if (r.status === 'pending_review') pendingReviewPaise += r.amountPaise;
    else if (r.status === 'approved' || r.status === 'available' || r.status === 'withdrawn') {
      approvedAndAvailableTotalPaise += r.amountPaise;
    } else if (r.status === 'rejected' || r.status === 'reversed') {
      rejectedOrReversedPaise += r.amountPaise;
    }
  }

  let reservedForWithdrawalPaise = 0;
  let withdrawnTotalPaise = 0;
  for (const w of withdrawals) {
    if (w.status === 'requested' || w.status === 'approved' || w.status === 'processing') {
      reservedForWithdrawalPaise += w.amountPaise;
    } else if (w.status === 'paid' || w.status === 'simulated_paid') {
      withdrawnTotalPaise += w.amountPaise;
    }
  }

  const availablePaise = Math.max(
    0,
    approvedAndAvailableTotalPaise - reservedForWithdrawalPaise - withdrawnTotalPaise,
  );

  const updated: UserWalletEntity = {
    ...existing,
    estimatedPaise,
    pendingReviewPaise,
    approvedPaise: approvedAndAvailableTotalPaise,
    availablePaise,
    reservedForWithdrawalPaise,
    withdrawnTotalPaise,
    rejectedOrReversedPaise,
    updatedAt: new Date().toISOString(),
  };
  state.userWallets.set(userId, updated);
  return updated;
}

export function evaluateMilestonesInState(
  state: MemoryStoreState,
  input: {
    campaignId: string;
    sharerUserId: string;
    shareLinkId: string | null;
    aggregate: CampaignEngagementAggregateEntity;
  },
): { createdRewards: RewardTransactionEntity[]; budgetExhausted: boolean } {
  const campaign = state.campaigns.get(input.campaignId);
  if (!campaign || !campaign.rewardEnabled || !campaign.fundedAt) {
    return { createdRewards: [], budgetExhausted: false };
  }

  const settings = state.platformSettings;
  const now = new Date();
  const nowIso = now.toISOString();
  const availableAt = new Date(
    now.getTime() + settings.defaultPendingReviewHours * 60 * 60 * 1000,
  ).toISOString();

  const createdRewards: RewardTransactionEntity[] = [];
  let budgetExhausted = false;

  const tryCreateMilestone = (
    metricType: 'like_milestone' | 'view_milestone',
    milestoneNumber: number,
    amountPaise: number,
  ): boolean => {
    if (amountPaise <= 0) return false;
    const idempotencyKey = `reward:${campaign.id}:${input.sharerUserId}:${metricType}:${milestoneNumber}`;
    if (state.rewardIdempotencyKeys.has(idempotencyKey)) {
      return false;
    }

    const latestCampaign = state.campaigns.get(campaign.id)!;
    const effectiveCap = Math.min(
      latestCampaign.allocation.rewardPoolPaise,
      latestCampaign.maxRewardCapPaise,
    );
    const remainingPool =
      effectiveCap - latestCampaign.spentRewardPaise - latestCampaign.reservedRewardPaise;

    if (remainingPool < amountPaise) {
      budgetExhausted = true;
      if (latestCampaign.status === 'active') {
        state.campaigns.set(latestCampaign.id, {
          ...latestCampaign,
          status: 'budget_exhausted',
          updatedAt: nowIso,
        });
        createNotification({
          userId: latestCampaign.ownerUserId,
          type: 'campaign_budget',
          title: `Campaign Budget Exhausted: ${latestCampaign.title}`,
          message:
            'Your funded reward pool cannot cover additional milestones. Reward accrual has been paused safely.',
          link: `/business/campaigns/${latestCampaign.id}`,
        });
      }
      return false;
    }

    // Reserve from campaign reward pool atomically
    const nextReserved = latestCampaign.reservedRewardPaise + amountPaise;
    const remainingAfter = effectiveCap - latestCampaign.spentRewardPaise - nextReserved;
    state.campaigns.set(latestCampaign.id, {
      ...latestCampaign,
      reservedRewardPaise: nextReserved,
      ...(remainingAfter === 0 ? { status: 'budget_exhausted' as const } : {}),
      updatedAt: nowIso,
    });

    const ledger: CampaignLedgerEntity = {
      id: newId('cleg'),
      campaignId: latestCampaign.id,
      businessId: latestCampaign.businessId,
      type: 'reward_reserve',
      amountPaise: -amountPaise,
      rewardPoolAvailableAfterPaise: remainingAfter,
      referenceId: idempotencyKey,
      actorUserId: 'system',
      reason: `Reserved reward for ${metricType} #${milestoneNumber} (sharer ${input.sharerUserId})`,
      idempotencyKey,
      createdAt: nowIso,
    };
    state.campaignLedgers.unshift(ledger);

    const reward: RewardTransactionEntity = {
      id: newId('rew'),
      userId: input.sharerUserId,
      campaignId: latestCampaign.id,
      shareLinkId: input.shareLinkId,
      metricType,
      milestoneNumber,
      amountPaise,
      status: 'pending_review',
      statusReason: `Milestone #${milestoneNumber} reached; under ${settings.defaultPendingReviewHours}h review window.`,
      availableAt,
      idempotencyKey,
      actorUserId: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.rewardTransactions.set(reward.id, reward);
    state.rewardIdempotencyKeys.add(idempotencyKey);
    createdRewards.push(reward);

    if (remainingAfter > 0 && remainingAfter <= Math.floor(effectiveCap * 0.15)) {
      createNotification({
        userId: latestCampaign.ownerUserId,
        type: 'campaign_budget',
        title: `Campaign Budget Low: ${latestCampaign.title}`,
        message: `Only ₹${(remainingAfter / 100).toFixed(2)} remains in your campaign reward pool.`,
        link: `/business/campaigns/${latestCampaign.id}`,
      });
    }

    createNotification({
      userId: input.sharerUserId,
      type: 'reward_status',
      title: 'Milestone Reward Pending Review',
      message: `Earned ₹${(amountPaise / 100).toFixed(2)} for ${metricType === 'like_milestone' ? 'valid likes' : 'qualified views'} on "${latestCampaign.title}".`,
      link: '/wallet',
    });

    return true;
  };

  const targetLikeMilestones = calculateWholeMilestones(
    input.aggregate.validAttributedLikes,
    campaign.rewardRates.likeMilestoneSize,
  );
  if (targetLikeMilestones > input.aggregate.likeMilestonesReservedOrPaid) {
    for (
      let m = input.aggregate.likeMilestonesReservedOrPaid + 1;
      m <= targetLikeMilestones;
      m += 1
    ) {
      const ok = tryCreateMilestone(
        'like_milestone',
        m,
        campaign.rewardRates.likeRewardPaisePerBlock,
      );
      if (ok) {
        input.aggregate.likeMilestonesReservedOrPaid = m;
      } else {
        break;
      }
    }
  }

  const targetViewMilestones = calculateWholeMilestones(
    input.aggregate.validAttributedViews,
    campaign.rewardRates.viewMilestoneSize,
  );
  if (targetViewMilestones > input.aggregate.viewMilestonesReservedOrPaid) {
    for (
      let m = input.aggregate.viewMilestonesReservedOrPaid + 1;
      m <= targetViewMilestones;
      m += 1
    ) {
      const ok = tryCreateMilestone(
        'view_milestone',
        m,
        campaign.rewardRates.viewRewardPaisePerBlock,
      );
      if (ok) {
        input.aggregate.viewMilestonesReservedOrPaid = m;
      } else {
        break;
      }
    }
  }

  input.aggregate.updatedAt = nowIso;
  state.campaignEngagementAggregates.set(input.aggregate.id, input.aggregate);
  recomputeWalletFromRewards(state, input.sharerUserId);

  return { createdRewards, budgetExhausted };
}

export function reverseLikeMilestoneIfBelowThresholdInState(
  state: MemoryStoreState,
  campaignId: string,
  sharerUserId: string,
  aggregate: CampaignEngagementAggregateEntity,
) {
  const campaign = state.campaigns.get(campaignId);
  if (!campaign) return;
  const thresholdNeeded =
    aggregate.likeMilestonesReservedOrPaid * campaign.rewardRates.likeMilestoneSize;
  if (aggregate.validAttributedLikes >= thresholdNeeded) return;

  // Find latest pending_review or estimated like milestone for this sharer+campaign and reverse it
  const candidate = [...state.rewardTransactions.values()].find(
    (r) =>
      r.campaignId === campaignId &&
      r.userId === sharerUserId &&
      r.metricType === 'like_milestone' &&
      r.milestoneNumber === aggregate.likeMilestonesReservedOrPaid &&
      (r.status === 'pending_review' || r.status === 'estimated'),
  );
  if (!candidate) return;

  const nowIso = new Date().toISOString();
  state.rewardTransactions.set(candidate.id, {
    ...candidate,
    status: 'reversed',
    statusReason: 'Attributed like was removed before reward settlement',
    updatedAt: nowIso,
  });

  const latestCampaign = state.campaigns.get(campaignId)!;
  const nextReserved = Math.max(0, latestCampaign.reservedRewardPaise - candidate.amountPaise);
  state.campaigns.set(campaignId, {
    ...latestCampaign,
    reservedRewardPaise: nextReserved,
    updatedAt: nowIso,
  });

  const effectiveCap = Math.min(
    latestCampaign.allocation.rewardPoolPaise,
    latestCampaign.maxRewardCapPaise,
  );
  const remainingAfter = effectiveCap - latestCampaign.spentRewardPaise - nextReserved;

  state.campaignLedgers.unshift({
    id: newId('cleg'),
    campaignId,
    businessId: latestCampaign.businessId,
    type: 'reward_reversal',
    amountPaise: candidate.amountPaise,
    rewardPoolAvailableAfterPaise: remainingAfter,
    referenceId: candidate.id,
    actorUserId: 'system',
    reason: 'Reversed pending like milestone after like removal',
    idempotencyKey: `reverse:${candidate.id}:${nowIso}`,
    createdAt: nowIso,
  });

  recomputeWalletFromRewards(state, sharerUserId);
}

export async function adminReviewReward(input: {
  rewardId: string;
  adminUserId: string;
  decision: 'available' | 'rejected' | 'reversed';
  reason: string;
}): Promise<RewardTransactionEntity> {
  return db.runInTransaction([`reward:${input.rewardId}`], (state) => {
    const reward = state.rewardTransactions.get(input.rewardId);
    if (!reward) {
      throw new NotFoundError('Reward transaction not found');
    }
    if (reward.status === 'withdrawn') {
      throw new BadRequestError('Cannot modify a reward that has already been withdrawn');
    }

    const campaign = state.campaigns.get(reward.campaignId);
    const nowIso = new Date().toISOString();
    const prevStatus: RewardStatus = reward.status;

    const updated: RewardTransactionEntity = {
      ...reward,
      status: input.decision,
      statusReason: input.reason,
      actorUserId: input.adminUserId,
      updatedAt: nowIso,
    };
    state.rewardTransactions.set(reward.id, updated);

    if (campaign) {
      if (input.decision === 'available' && (prevStatus === 'pending_review' || prevStatus === 'estimated' || prevStatus === 'approved')) {
        const nextReserved = Math.max(0, campaign.reservedRewardPaise - reward.amountPaise);
        const nextSpent = campaign.spentRewardPaise + reward.amountPaise;
        state.campaigns.set(campaign.id, {
          ...campaign,
          reservedRewardPaise: nextReserved,
          spentRewardPaise: nextSpent,
          updatedAt: nowIso,
        });
        const effectiveCap = Math.min(campaign.allocation.rewardPoolPaise, campaign.maxRewardCapPaise);
        state.campaignLedgers.unshift({
          id: newId('cleg'),
          campaignId: campaign.id,
          businessId: campaign.businessId,
          type: 'reward_release',
          amountPaise: 0,
          rewardPoolAvailableAfterPaise: Math.max(0, effectiveCap - nextSpent - nextReserved),
          referenceId: reward.id,
          actorUserId: input.adminUserId,
          reason: `Admin approved reward ${reward.id}: ${input.reason}`,
          idempotencyKey: `approve:${reward.id}`,
          createdAt: nowIso,
        });
      } else if ((input.decision === 'rejected' || input.decision === 'reversed') && (prevStatus === 'pending_review' || prevStatus === 'estimated')) {
        const nextReserved = Math.max(0, campaign.reservedRewardPaise - reward.amountPaise);
        state.campaigns.set(campaign.id, {
          ...campaign,
          reservedRewardPaise: nextReserved,
          updatedAt: nowIso,
        });
        const effectiveCap = Math.min(campaign.allocation.rewardPoolPaise, campaign.maxRewardCapPaise);
        state.campaignLedgers.unshift({
          id: newId('cleg'),
          campaignId: campaign.id,
          businessId: campaign.businessId,
          type: 'reward_reversal',
          amountPaise: reward.amountPaise,
          rewardPoolAvailableAfterPaise: Math.max(0, effectiveCap - campaign.spentRewardPaise - nextReserved),
          referenceId: reward.id,
          actorUserId: input.adminUserId,
          reason: `Admin ${input.decision} reward ${reward.id}: ${input.reason}`,
          idempotencyKey: `reject:${reward.id}`,
          createdAt: nowIso,
        });
      }
    }

    recomputeWalletFromRewards(state, reward.userId);

    createNotification({
      userId: reward.userId,
      type: 'reward_status',
      title: input.decision === 'available' ? 'Reward Approved & Available' : 'Reward Rejected',
      message: `${input.decision === 'available' ? 'Approved' : 'Updated'}: ₹${(reward.amountPaise / 100).toFixed(2)} — ${input.reason}`,
      link: '/wallet',
    });

    recordAdminAuditLog({
      actorUserId: input.adminUserId,
      action: `REWARD_${input.decision.toUpperCase()}`,
      targetType: 'reward_transaction',
      targetId: reward.id,
      reason: input.reason,
      beforeState: { status: prevStatus },
      afterState: { status: input.decision },
    });

    return updated;
  });
}

export function listMyRewards(userId: string) {
  return [...db.state.rewardTransactions.values()]
    .filter((r) => r.userId === userId)
    .map((r) => ({
      ...r,
      campaignTitle: db.state.campaigns.get(r.campaignId)?.title ?? 'Campaign',
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
