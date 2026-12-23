import { BadRequestError, NotFoundError } from '../../shared/errors.js';
import type {
  AccountStatus,
  BusinessVerificationStatus,
  CampaignStatus,
  PlatformSettingsEntity,
  UserRole,
} from '../../shared/types.js';
import { db } from '../../store/memoryStore.js';
import { createNotification } from '../notifications/notifications.service.js';
import { creditTokensAtomic } from '../tokens/tokens.service.js';
import { toSafeUser } from '../users/users.service.js';
import { recordAdminAuditLog } from './audit.service.js';

export function listAllUsersAdmin(filters: { role?: UserRole; status?: AccountStatus; q?: string }) {
  const q = filters.q?.trim().toLowerCase();
  return [...db.state.users.values()]
    .filter((u) => (filters.role ? u.role === filters.role : true))
    .filter((u) => (filters.status ? u.status === filters.status : true))
    .filter((u) => (q ? `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q) : true))
    .map(toSafeUser)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateUserStatusAdmin(input: {
  targetUserId: string;
  adminUserId: string;
  status: AccountStatus;
  phoneVerified?: boolean;
  reason: string;
}) {
  const user = db.state.users.get(input.targetUserId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (user.id === input.adminUserId && input.status === 'suspended') {
    throw new BadRequestError('Super Admin cannot suspend their own account');
  }
  const before = { status: user.status, phoneVerified: user.phoneVerified };
  const updated = {
    ...user,
    status: input.status,
    ...(input.phoneVerified !== undefined ? { phoneVerified: input.phoneVerified } : {}),
    updatedAt: new Date().toISOString(),
  };
  db.state.users.set(user.id, updated);

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: 'USER_STATUS_UPDATED',
    targetType: 'user',
    targetId: user.id,
    reason: input.reason,
    beforeState: before,
    afterState: { status: updated.status, phoneVerified: updated.phoneVerified },
  });

  return toSafeUser(updated);
}

export function listAllBusinessesAdmin() {
  return [...db.state.businesses.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateBusinessVerificationAdmin(input: {
  businessId: string;
  adminUserId: string;
  verificationStatus: BusinessVerificationStatus;
  reason: string;
}) {
  const biz = db.state.businesses.get(input.businessId);
  if (!biz) {
    throw new NotFoundError('Business not found');
  }
  const prev = biz.verificationStatus;
  const updated = {
    ...biz,
    verificationStatus: input.verificationStatus,
    updatedAt: new Date().toISOString(),
  };
  db.state.businesses.set(biz.id, updated);

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: 'BUSINESS_VERIFICATION_UPDATED',
    targetType: 'business',
    targetId: biz.id,
    reason: input.reason,
    beforeState: { verificationStatus: prev },
    afterState: { verificationStatus: updated.verificationStatus },
  });

  createNotification({
    userId: biz.ownerUserId,
    type: 'announcement',
    title: `Business Verification: ${input.verificationStatus.toUpperCase()}`,
    message: `${biz.name} verification status changed to ${input.verificationStatus}. ${input.reason}`,
    link: '/business/settings',
  });

  return updated;
}

export async function adjustBusinessTokensAdmin(input: {
  businessId: string;
  adminUserId: string;
  amount: number;
  reason: string;
}) {
  const before = db.state.businesses.get(input.businessId)?.tokenBalance ?? 0;
  const result = await creditTokensAtomic({
    businessId: input.businessId,
    actorUserId: input.adminUserId,
    amount: input.amount,
    type: 'admin_adjustment',
    referenceType: 'admin',
    referenceId: input.businessId,
    reason: input.reason,
  });

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: 'BUSINESS_TOKENS_ADJUSTED',
    targetType: 'business',
    targetId: input.businessId,
    reason: input.reason,
    beforeState: { tokenBalance: before },
    afterState: { tokenBalance: result.newBalance, delta: input.amount },
  });

  return result;
}

export function listAllCampaignsAdmin(status?: CampaignStatus) {
  return [...db.state.campaigns.values()]
    .filter((c) => (status ? c.status === status : true))
    .map((c) => ({
      ...c,
      businessName: db.state.businesses.get(c.businessId)?.name ?? 'Business',
      post: c.postId ? db.state.posts.get(c.postId) ?? null : null,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function moderateCampaignAdmin(input: {
  campaignId: string;
  adminUserId: string;
  status: CampaignStatus;
  reason: string;
  overrideRates?: {
    likeRewardPaisePerBlock?: number;
    viewRewardPaisePerBlock?: number;
    maxRewardCapPaise?: number;
  };
}) {
  const campaign = db.state.campaigns.get(input.campaignId);
  if (!campaign) {
    throw new NotFoundError('Campaign not found');
  }
  if (input.status === 'active' && !campaign.fundedAt && campaign.budgetPaise > 0) {
    throw new BadRequestError('Cannot activate an unfunded reward campaign');
  }

  const now = new Date().toISOString();
  const prevState = {
    status: campaign.status,
    rewardRates: campaign.rewardRates,
    maxRewardCapPaise: campaign.maxRewardCapPaise,
  };

  const updated = {
    ...campaign,
    status: input.status,
    moderationReason: input.reason,
    ...(input.overrideRates
      ? {
          rewardRates: {
            ...campaign.rewardRates,
            ...(input.overrideRates.likeRewardPaisePerBlock !== undefined
              ? { likeRewardPaisePerBlock: input.overrideRates.likeRewardPaisePerBlock }
              : {}),
            ...(input.overrideRates.viewRewardPaisePerBlock !== undefined
              ? { viewRewardPaisePerBlock: input.overrideRates.viewRewardPaisePerBlock }
              : {}),
          },
          ...(input.overrideRates.maxRewardCapPaise !== undefined
            ? {
                maxRewardCapPaise: Math.min(
                  input.overrideRates.maxRewardCapPaise,
                  campaign.allocation.rewardPoolPaise,
                ),
              }
            : {}),
        }
      : {}),
    updatedAt: now,
  };

  db.state.campaigns.set(campaign.id, updated);
  if (updated.postId) {
    const post = db.state.posts.get(updated.postId);
    if (post) {
      db.state.posts.set(post.id, {
        ...post,
        isPublished: updated.status === 'active',
        updatedAt: now,
      });
    }
  }

  createNotification({
    userId: campaign.ownerUserId,
    type: 'campaign_status',
    title: `Campaign ${input.status.replace('_', ' ').toUpperCase()}: ${campaign.title}`,
    message: input.reason,
    link: `/business/campaigns/${campaign.id}`,
  });

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: `CAMPAIGN_MODERATED_${input.status.toUpperCase()}`,
    targetType: 'campaign',
    targetId: campaign.id,
    reason: input.reason,
    beforeState: prevState,
    afterState: {
      status: updated.status,
      rewardRates: updated.rewardRates,
      maxRewardCapPaise: updated.maxRewardCapPaise,
    },
  });

  return updated;
}

export function getPlatformSettings(): PlatformSettingsEntity {
  return db.state.platformSettings;
}

export function updatePlatformSettingsAdmin(
  adminUserId: string,
  patch: Partial<Omit<PlatformSettingsEntity, 'id' | 'updatedAt'>>,
  reason: string,
): PlatformSettingsEntity {
  const prev = structuredClone(db.state.platformSettings);

  if (patch.campaignAllocationPercents) {
    const sum =
      patch.campaignAllocationPercents.rewardPoolPercent +
      patch.campaignAllocationPercents.platformFeePercent +
      patch.campaignAllocationPercents.aiOperationsPercent;
    if (sum !== 100) {
      throw new BadRequestError('Campaign allocation percentages must sum to 100');
    }
  }

  const next: PlatformSettingsEntity = {
    ...prev,
    ...patch,
    id: 'global',
    updatedAt: new Date().toISOString(),
  };
  db.state.platformSettings = next;

  recordAdminAuditLog({
    actorUserId: adminUserId,
    action: 'PLATFORM_SETTINGS_UPDATED',
    targetType: 'platform_settings',
    targetId: 'global',
    reason,
    beforeState: prev as unknown as Record<string, unknown>,
    afterState: next as unknown as Record<string, unknown>,
  });

  return next;
}

export function listAllRewardsAdmin() {
  return [...db.state.rewardTransactions.values()]
    .map((r) => ({
      ...r,
      userName: db.state.users.get(r.userId)?.name ?? 'User',
      userEmail: db.state.users.get(r.userId)?.email ?? '',
      campaignTitle: db.state.campaigns.get(r.campaignId)?.title ?? 'Campaign',
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listAllWithdrawalsAdmin() {
  return [...db.state.withdrawals.values()]
    .map((w) => ({
      ...w,
      userName: db.state.users.get(w.userId)?.name ?? 'User',
      userEmail: db.state.users.get(w.userId)?.email ?? '',
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listAllPaymentsAdmin() {
  return [...db.state.payments.values()]
    .map((p) => ({
      ...p,
      businessName: p.businessId ? db.state.businesses.get(p.businessId)?.name ?? '' : '',
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listFraudAndEngagementSignalsAdmin() {
  return [...db.state.engagementEvents]
    .filter((e) => e.validationStatus !== 'valid')
    .slice(-200)
    .reverse()
    .map((e) => ({
      ...e,
      campaignTitle: e.campaignId
        ? db.state.campaigns.get(e.campaignId)?.title ?? 'Campaign'
        : db.state.posts.get(e.postId)?.title ?? 'Creator Post',
    }));
}

export function listAllTokenLedgerAdmin() {
  return db.state.tokenTransactions.slice(0, 300).map((t) => ({
    ...t,
    businessName: t.businessId
      ? db.state.businesses.get(t.businessId)?.name ?? 'Business'
      : db.state.users.get(t.userId)?.name ?? 'Creator',
  }));
}

export function listAllSubscriptionsAdmin() {
  return [...db.state.businessSubscriptions.values()]
    .map((s) => ({
      ...s,
      userName: db.state.users.get(s.userId)?.name ?? 'User',
      userEmail: db.state.users.get(s.userId)?.email ?? '',
      businessName: s.businessId ? db.state.businesses.get(s.businessId)?.name ?? null : null,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listAllPostsAdmin() {
  return [...db.state.posts.values()]
    .map((p) => ({
      ...p,
      businessName: p.businessId ? db.state.businesses.get(p.businessId)?.name ?? null : null,
      authorEmail: db.state.users.get(p.authorUserId)?.email ?? '',
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function moderatePostAdmin(input: {
  postId: string;
  adminUserId: string;
  action: 'hide' | 'restore' | 'remove';
  reason: string;
}) {
  const post = db.state.posts.get(input.postId);
  if (!post) {
    throw new NotFoundError('Post not found');
  }
  const now = new Date().toISOString();
  const prevState = {
    isPublished: post.isPublished,
    moderationStatus: post.moderationStatus ?? 'active',
  };

  const nextModerationStatus =
    input.action === 'hide' ? 'hidden' : input.action === 'remove' ? 'removed' : 'active';
  const nextIsPublished = input.action === 'restore';

  const updated = {
    ...post,
    isPublished: nextIsPublished,
    moderationStatus: nextModerationStatus as 'active' | 'hidden' | 'removed',
    moderationReason: input.reason,
    moderatedByAdminId: input.adminUserId,
    moderatedAt: now,
    updatedAt: now,
  };
  db.state.posts.set(post.id, updated);

  if (post.campaignId) {
    const cmp = db.state.campaigns.get(post.campaignId);
    if (cmp && (input.action === 'hide' || input.action === 'remove')) {
      db.state.campaigns.set(cmp.id, {
        ...cmp,
        status: input.action === 'remove' ? 'rejected' : 'paused',
        moderationReason: input.reason,
        updatedAt: now,
      });
    } else if (cmp && input.action === 'restore' && cmp.fundedAt !== null) {
      db.state.campaigns.set(cmp.id, {
        ...cmp,
        status: 'active',
        moderationReason: input.reason,
        updatedAt: now,
      });
    }
  }

  createNotification({
    userId: post.authorUserId,
    type: 'campaign_status',
    title: `Post ${nextModerationStatus.toUpperCase()}: ${post.title}`,
    message: input.reason,
    link: '/feed',
  });

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: `POST_${input.action.toUpperCase()}`,
    targetType: 'post',
    targetId: post.id,
    reason: input.reason,
    beforeState: prevState,
    afterState: {
      isPublished: updated.isPublished,
      moderationStatus: updated.moderationStatus,
    },
  });

  return updated;
}

export function permanentlyDeletePostAdmin(input: {
  postId: string;
  adminUserId: string;
  reason: string;
}) {
  const post = db.state.posts.get(input.postId);
  if (!post) {
    throw new NotFoundError('Post not found');
  }
  const now = new Date().toISOString();
  const prevState = {
    id: post.id,
    title: post.title,
    authorUserId: post.authorUserId,
    campaignId: post.campaignId,
    isPublished: post.isPublished,
    moderationStatus: post.moderationStatus ?? 'active',
  };

  db.state.posts.delete(post.id);

  if (post.campaignId) {
    const cmp = db.state.campaigns.get(post.campaignId);
    if (cmp && cmp.postId === post.id) {
      db.state.campaigns.set(cmp.id, {
        ...cmp,
        postId: null,
        status: 'rejected',
        moderationReason: `Post permanently deleted by admin: ${input.reason}`,
        updatedAt: now,
      });
    }
  }

  for (const [crtId, crt] of db.state.generatedCreatives.entries()) {
    if (crt.publishedPostId === post.id) {
      db.state.generatedCreatives.set(crtId, {
        ...crt,
        publishedPostId: null,
        status: 'ready',
        updatedAt: now,
      });
    }
  }

  for (const [cmtId, cmt] of db.state.comments.entries()) {
    if (cmt.postId === post.id) {
      db.state.comments.set(cmtId, { ...cmt, status: 'removed', updatedAt: now });
    }
  }

  createNotification({
    userId: post.authorUserId,
    type: 'campaign_status',
    title: `Post Permanently Removed: ${post.title}`,
    message: input.reason,
    link: '/feed',
  });

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: 'POST_PERMANENTLY_DELETED',
    targetType: 'post',
    targetId: post.id,
    reason: input.reason,
    beforeState: prevState,
    afterState: null,
  });

  return { deleted: true, postId: post.id };
}

export function broadcastAnnouncementAdmin(input: {
  adminUserId: string;
  title: string;
  message: string;
  targetRole?: UserRole;
}) {
  const users = [...db.state.users.values()].filter(
    (u) => u.status === 'active' && (!input.targetRole || u.role === input.targetRole),
  );
  for (const user of users) {
    createNotification({
      userId: user.id,
      type: 'announcement',
      title: input.title,
      message: input.message,
      link: null,
    });
  }
  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: 'ANNOUNCEMENT_BROADCAST',
    targetType: 'announcement',
    targetId: input.targetRole ?? 'all',
    reason: input.title,
    afterState: { recipientsCount: users.length, message: input.message },
  });
  return { notifiedCount: users.length };
}
