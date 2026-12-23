import { assertIntegerPaise, calculateCampaignAllocation } from '../../shared/currency.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import type {
  BusinessWalletTransactionEntity,
  CampaignEntity,
  CampaignLedgerEntity,
  PaymentEntity,
} from '../../shared/types.js';
import { db, newId, type MemoryStoreState } from '../../store/memoryStore.js';
import { createNotification } from '../notifications/notifications.service.js';
import { getActiveEligibleBusinessSubscription } from '../subscriptions/subscriptions.service.js';

export function getBusinessWalletOverview(businessId: string) {
  const business = db.state.businesses.get(businessId);
  if (!business) {
    throw new NotFoundError('Business profile not found');
  }
  const pendingTopupPaise = [...db.state.payments.values()]
    .filter(
      (p) =>
        p.businessId === businessId &&
        p.purpose === 'business_wallet_topup' &&
        p.status === 'authorized',
    )
    .reduce((acc, p) => acc + p.amountPaise, 0);
  const transactions = db.state.businessWalletTransactions
    .filter((t) => t.businessId === businessId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    businessId: business.id,
    walletBalancePaise: business.walletBalancePaise,
    pendingTopupPaise,
    transactions,
  };
}

export function creditBusinessWalletInState(
  state: MemoryStoreState,
  input: {
    businessId: string;
    actorUserId: string;
    amountPaise: number;
    type: 'credit_upi_topup' | 'credit_campaign_refund' | 'admin_adjustment';
    referenceType: 'payment' | 'campaign' | 'admin';
    referenceId: string;
    upiUtrReference?: string | null;
    reason: string;
    idempotencyKey: string;
  },
): BusinessWalletTransactionEntity {
  assertIntegerPaise(input.amountPaise, 'amountPaise');
  if (input.amountPaise <= 0) {
    throw new BadRequestError('Credit amount must be positive');
  }

  const existing = state.businessWalletTransactions.find(
    (t) => t.idempotencyKey === input.idempotencyKey,
  );
  if (existing) {
    return existing;
  }

  const business = state.businesses.get(input.businessId);
  if (!business) {
    throw new NotFoundError('Business profile not found');
  }

  const nextBalance = business.walletBalancePaise + input.amountPaise;
  const now = new Date().toISOString();
  state.businesses.set(business.id, {
    ...business,
    walletBalancePaise: nextBalance,
    updatedAt: now,
  });

  const tx: BusinessWalletTransactionEntity = {
    id: newId('bwtx'),
    businessId: business.id,
    ownerUserId: business.ownerUserId,
    actorUserId: input.actorUserId,
    type: input.type,
    amountPaise: input.amountPaise,
    balanceAfterPaise: nextBalance,
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    upiUtrReference: input.upiUtrReference ?? null,
    reason: input.reason,
    idempotencyKey: input.idempotencyKey,
    createdAt: now,
  };
  state.businessWalletTransactions.unshift(tx);
  return tx;
}

export function applyCampaignFundingInState(
  state: MemoryStoreState,
  input: {
    campaignId: string;
    referenceId: string;
    referenceLabel: string;
    actorUserId: string;
  },
): CampaignEntity {
  const campaign = state.campaigns.get(input.campaignId);
  if (!campaign) {
    throw new NotFoundError('Campaign not found during funding');
  }
  if (campaign.fundedAt) {
    return campaign;
  }

  const settings = state.platformSettings;
  const allocation = calculateCampaignAllocation(
    campaign.budgetPaise,
    settings.campaignAllocationPercents,
  );
  const now = new Date().toISOString();
  const hasActiveSub = Boolean(
    getActiveEligibleBusinessSubscription(campaign.ownerUserId, campaign.businessId),
  );
  const startsInFuture = new Date(campaign.startsAt).getTime() > Date.now() + 60_000;
  const nextStatus = !hasActiveSub
    ? 'scheduled'
    : startsInFuture
      ? 'scheduled'
      : 'active';

  const updatedCampaign: CampaignEntity = {
    ...campaign,
    allocation,
    fundedAt: now,
    status: campaign.status === 'draft' ? nextStatus : campaign.status,
    updatedAt: now,
  };
  state.campaigns.set(campaign.id, updatedCampaign);

  const post = campaign.postId ? state.posts.get(campaign.postId) : null;
  if (post) {
    state.posts.set(post.id, {
      ...post,
      isPublished: updatedCampaign.status === 'active',
      updatedAt: now,
    });
  }

  const ledgerEntries: CampaignLedgerEntity[] = [
    {
      id: newId('cleg'),
      campaignId: campaign.id,
      businessId: campaign.businessId,
      type: 'funding',
      amountPaise: allocation.rewardPoolPaise,
      rewardPoolAvailableAfterPaise: allocation.rewardPoolPaise,
      referenceId: input.referenceId,
      actorUserId: input.actorUserId,
      reason: `Reward pool funded from ${input.referenceLabel}`,
      idempotencyKey: `fund:${input.referenceId}`,
      createdAt: now,
    },
    {
      id: newId('cleg'),
      campaignId: campaign.id,
      businessId: campaign.businessId,
      type: 'platform_fee',
      amountPaise: allocation.platformFeePaise,
      rewardPoolAvailableAfterPaise: allocation.rewardPoolPaise,
      referenceId: input.referenceId,
      actorUserId: input.actorUserId,
      reason: `Platform service fee (${settings.campaignAllocationPercents.platformFeePercent}%)`,
      idempotencyKey: `fee:${input.referenceId}`,
      createdAt: now,
    },
    {
      id: newId('cleg'),
      campaignId: campaign.id,
      businessId: campaign.businessId,
      type: 'ai_operations_allocation',
      amountPaise: allocation.aiOperationsPaise,
      rewardPoolAvailableAfterPaise: allocation.rewardPoolPaise,
      referenceId: input.referenceId,
      actorUserId: input.actorUserId,
      reason: `AI & operations allocation (${settings.campaignAllocationPercents.aiOperationsPercent}%)`,
      idempotencyKey: `aiops:${input.referenceId}`,
      createdAt: now,
    },
  ];
  state.campaignLedgers.unshift(...ledgerEntries);

  createNotification({
    userId: campaign.ownerUserId,
    type: 'campaign_status',
    title: `Campaign Funded: ${campaign.title}`,
    message:
      updatedCampaign.status === 'active'
        ? 'Your campaign fund is verified and published immediately to the live feed.'
        : !hasActiveSub
          ? 'Your campaign is funded and saved as scheduled; renew your business subscription to publish it.'
          : 'Your campaign is funded and scheduled to publish automatically at its start time.',
    link: `/business/campaigns`,
  });

  return updatedCampaign;
}

export async function fundCampaignFromBusinessWallet(input: {
  campaignId: string;
  actorUserId: string;
  actorRole: string;
}): Promise<{
  campaign: CampaignEntity;
  walletBalancePaise: number;
  walletTransaction: BusinessWalletTransactionEntity;
}> {
  const initialCampaign = db.state.campaigns.get(input.campaignId);
  if (!initialCampaign) {
    throw new NotFoundError('Campaign not found');
  }
  if (input.actorRole !== 'business' || initialCampaign.ownerUserId !== input.actorUserId) {
    throw new ForbiddenError('Only the owning business account can fund this campaign');
  }

  return db.runInTransaction(
    [`business-wallet:${initialCampaign.businessId}`, `campaign:${initialCampaign.id}`],
    (state) => {
      const campaign = state.campaigns.get(input.campaignId);
      if (!campaign) {
        throw new NotFoundError('Campaign not found');
      }
      if (campaign.fundedAt) {
        throw new BadRequestError('Campaign is already funded');
      }
      if (campaign.budgetPaise < 100) {
        throw new BadRequestError('Campaign budget must be at least ₹1');
      }

      const business = state.businesses.get(campaign.businessId);
      if (!business) {
        throw new NotFoundError('Business profile not found');
      }

      const idempotencyKey = `fund-wallet:${campaign.id}`;
      const existingTx = state.businessWalletTransactions.find(
        (t) => t.idempotencyKey === idempotencyKey,
      );
      if (existingTx) {
        return {
          campaign,
          walletBalancePaise: business.walletBalancePaise,
          walletTransaction: existingTx,
        };
      }

      if (business.walletBalancePaise < campaign.budgetPaise) {
        const shortageRupees = ((campaign.budgetPaise - business.walletBalancePaise) / 100).toFixed(2);
        throw new BadRequestError(
          `Insufficient Business Wallet balance. Add ₹${shortageRupees} via UPI QR first, or pay directly via UPI QR.`,
          {
            walletBalancePaise: business.walletBalancePaise,
            requiredPaise: campaign.budgetPaise,
          },
          'INSUFFICIENT_WALLET_BALANCE',
        );
      }

      const now = new Date().toISOString();
      const nextBalance = business.walletBalancePaise - campaign.budgetPaise;
      state.businesses.set(business.id, {
        ...business,
        walletBalancePaise: nextBalance,
        updatedAt: now,
      });

      const tx: BusinessWalletTransactionEntity = {
        id: newId('bwtx'),
        businessId: business.id,
        ownerUserId: business.ownerUserId,
        actorUserId: input.actorUserId,
        type: 'debit_campaign_fund',
        amountPaise: -campaign.budgetPaise,
        balanceAfterPaise: nextBalance,
        referenceType: 'campaign',
        referenceId: campaign.id,
        upiUtrReference: null,
        reason: `Funded campaign "${campaign.title}" to Admin pool (${state.platformSettings.campaignAllocationPercents.rewardPoolPercent}/${state.platformSettings.campaignAllocationPercents.platformFeePercent}/${state.platformSettings.campaignAllocationPercents.aiOperationsPercent} split)`,
        idempotencyKey,
        createdAt: now,
      };
      state.businessWalletTransactions.unshift(tx);

      const fundedCampaign = applyCampaignFundingInState(state, {
        campaignId: campaign.id,
        referenceId: tx.id,
        referenceLabel: `Business Wallet (${tx.id})`,
        actorUserId: input.actorUserId,
      });

      return {
        campaign: fundedCampaign,
        walletBalancePaise: nextBalance,
        walletTransaction: tx,
      };
    },
  );
}

export function createBusinessWalletTopupNotification(
  payment: PaymentEntity,
  utr: string | null,
  status: 'pending' | 'credited' | 'rejected',
  reason?: string,
) {
  const rupees = (payment.amountPaise / 100).toFixed(2);
  if (status === 'pending') {
    createNotification({
      userId: payment.userId,
      type: 'campaign_budget',
      title: `Wallet Top-Up Submitted (₹${rupees})`,
      message: `UPI UTR ${utr ?? '—'} received. ₹${rupees} will be credited to your Business Wallet once Admin verifies payment.`,
      link: '/business/campaigns',
    });
  } else if (status === 'credited') {
    createNotification({
      userId: payment.userId,
      type: 'campaign_budget',
      title: `₹${rupees} Added to Business Wallet`,
      message: `Payment ${utr ?? payment.invoiceNumber} validated and securely credited to your Business Rupee Wallet.`,
      link: '/business/campaigns',
    });
  } else {
    createNotification({
      userId: payment.userId,
      type: 'campaign_budget',
      title: `Wallet Top-Up Rejected (₹${rupees})`,
      message: reason || `Payment UTR ${utr ?? ''} could not be verified.`,
      link: '/business/campaigns',
    });
  }
}
