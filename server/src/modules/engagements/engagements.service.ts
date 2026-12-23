import crypto from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../shared/errors.js';
import type {
  CampaignEngagementAggregateEntity,
  EngagementEventEntity,
  PostEntity,
  ReferralAttributionEntity,
} from '../../shared/types.js';
import { db, hashSecret, newId, type MemoryStoreState } from '../../store/memoryStore.js';
import {
  evaluateMilestonesInState,
  reverseLikeMilestoneIfBelowThresholdInState,
} from '../rewards/rewards.service.js';

function resolvePostAndCampaign(state: MemoryStoreState, postId?: string, campaignId?: string) {
  let post: PostEntity | null = postId ? state.posts.get(postId) ?? null : null;
  let campaign = campaignId ? state.campaigns.get(campaignId) ?? null : null;

  if (!post && campaign?.postId) {
    post = state.posts.get(campaign.postId) ?? null;
  }
  if (!campaign && post?.campaignId) {
    campaign = state.campaigns.get(post.campaignId) ?? null;
  }

  if (!post || !post.isPublished) {
    throw new NotFoundError('Active post not found');
  }
  if (campaign && campaign.status !== 'active') {
    throw new NotFoundError('Active campaign not found');
  }

  return { post, campaign };
}

function isActiveLike(state: MemoryStoreState, postId: string, userId: string): boolean {
  const events = state.engagementEvents.filter(
    (e) =>
      e.postId === postId &&
      e.userId === userId &&
      (e.eventType === 'like' || e.eventType === 'unlike') &&
      e.validationStatus === 'valid',
  );
  if (events.length === 0) return false;
  return events[events.length - 1]?.eventType === 'like';
}

export function findValidAttribution(
  state: MemoryStoreState,
  targetId: string | null,
  postId: string,
  userId?: string,
  visitorSessionId?: string,
  shareCode?: string,
  refCode?: string,
): ReferralAttributionEntity | null {
  const keyId = targetId || postId;
  if (!keyId) return null;
  const nowIso = new Date().toISOString();

  if (userId) {
    const byUser = [...state.referralAttributions.values()].find(
      (a) =>
        (a.campaignId === keyId || a.postId === postId) &&
        a.attributedUserId === userId &&
        a.status === 'attributed' &&
        a.expiresAt > nowIso &&
        a.sharerUserId !== userId,
    );
    if (byUser) return byUser;
  }

  if (visitorSessionId) {
    const bySession = [...state.referralAttributions.values()].find(
      (a) =>
        (a.campaignId === keyId || a.postId === postId) &&
        a.visitorSessionId === visitorSessionId &&
        (a.status === 'attributed' || a.status === 'visit_recorded') &&
        a.expiresAt > nowIso &&
        (!userId || a.sharerUserId !== userId),
    );
    if (bySession) {
      if (userId && !bySession.attributedUserId && bySession.sharerUserId !== userId) {
        const upgraded = {
          ...bySession,
          attributedUserId: userId,
          status: 'attributed' as const,
          updatedAt: nowIso,
        };
        state.referralAttributions.set(bySession.id, upgraded);
        return upgraded;
      }
      return bySession;
    }
  }

  if (shareCode) {
    const link = [...state.shareLinks.values()].find((s) => s.code === shareCode);
    if (
      link &&
      (link.campaignId === keyId || link.postId === postId) &&
      (!refCode || !link.referralCode || link.referralCode === refCode) &&
      link.status === 'active' &&
      link.expiresAt > nowIso &&
      (!userId || link.sharerUserId !== userId)
    ) {
      const attr: ReferralAttributionEntity = {
        id: newId('attr'),
        shareLinkId: link.id,
        shareCode: link.code,
        referralCode: link.referralCode,
        campaignId: link.campaignId,
        postId: link.postId,
        sharerUserId: link.sharerUserId,
        visitorSessionId:
          visitorSessionId ??
          (userId ? `user_${userId}` : `anon_${crypto.randomBytes(6).toString('hex')}`),
        attributedUserId: userId ?? null,
        status: userId ? 'attributed' : 'visit_recorded',
        decisionReason: 'Attributed directly from verified share code on engagement',
        expiresAt: link.expiresAt,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.referralAttributions.set(attr.id, attr);
      return attr;
    }
  }

  return null;
}

export function getOrCreateAggregate(
  state: MemoryStoreState,
  targetId: string,
  sharerUserId: string,
): CampaignEngagementAggregateEntity {
  const key = `${targetId}:${sharerUserId}`;
  const existing = state.campaignEngagementAggregates.get(key);
  if (existing) return existing;

  const created: CampaignEngagementAggregateEntity = {
    id: key,
    campaignId: targetId,
    sharerUserId,
    validAttributedLikes: 0,
    validAttributedComments: 0,
    validAttributedViews: 0,
    likeMilestonesPaid: 0,
    viewMilestonesPaid: 0,
    likeMilestonesReservedOrPaid: 0,
    viewMilestonesReservedOrPaid: 0,
    updatedAt: new Date().toISOString(),
  };
  state.campaignEngagementAggregates.set(key, created);
  return created;
}

export function isSuspiciousTraffic(
  state: MemoryStoreState,
  ipHash: string,
  userAgent: string,
): { suspicious: boolean; reason: string } {
  const uaLower = userAgent.toLowerCase();
  if (
    uaLower.includes('bot') ||
    uaLower.includes('spider') ||
    uaLower.includes('crawl') ||
    uaLower.includes('headless') ||
    uaLower.includes('scrapy')
  ) {
    return { suspicious: true, reason: 'Automated bot or crawler user-agent excluded' };
  }

  const oneMinuteAgo = Date.now() - 60 * 1000;
  const recentIpEvents = state.engagementEvents.filter(
    (e) => e.ipHash === ipHash && new Date(e.createdAt).getTime() >= oneMinuteAgo,
  ).length;
  if (recentIpEvents >= 30) {
    return { suspicious: true, reason: 'High-frequency burst activity flagged for admin review' };
  }

  return { suspicious: false, reason: 'OK' };
}

export async function recordCampaignLike(input: {
  campaignId?: string;
  postId?: string;
  userId: string;
  visitorSessionId?: string;
  shareCode?: string;
  refCode?: string;
  ip: string;
  userAgent: string;
}) {
  const keyTarget = input.campaignId || input.postId || 'unknown';
  return db.runInTransaction(
    [`like:${keyTarget}:${input.userId}`, `target:${keyTarget}`],
    (state) => {
      const { post, campaign } = resolvePostAndCampaign(state, input.postId, input.campaignId);

      const ipHash = hashSecret(input.ip);
      const uaHash = hashSecret(input.userAgent);
      const botCheck = isSuspiciousTraffic(state, ipHash, input.userAgent);
      if (botCheck.suspicious) {
        state.engagementEvents.push({
          id: newId('eng'),
          campaignId: campaign?.id ?? null,
          postId: post.id,
          userId: input.userId,
          visitorSessionId: input.visitorSessionId ?? `user_${input.userId}`,
          eventType: 'like',
          shareLinkId: null,
          attributedSharerUserId: null,
          activeDurationMs: 0,
          visibilityRatio: 1,
          ipHash,
          userAgentHash: uaHash,
          validationStatus: 'flagged_suspicious',
          validationReason: botCheck.reason,
          dedupeKey: `like:flagged:${post.id}:${input.userId}:${Date.now()}`,
          createdAt: new Date().toISOString(),
        });
        throw new BadRequestError(botCheck.reason, undefined, 'SUSPICIOUS_ENGAGEMENT');
      }

      if (isActiveLike(state, post.id, input.userId)) {
        throw new ConflictError('You have already liked this post', 'DUPLICATE_LIKE');
      }

      const nowIso = new Date().toISOString();
      const attribution = findValidAttribution(
        state,
        campaign?.id ?? null,
        post.id,
        input.userId,
        input.visitorSessionId,
        input.shareCode,
        input.refCode,
      );
      const sharerUserId = attribution?.sharerUserId ?? null;
      const dedupeKey = `like:${post.id}:${input.userId}:${nowIso}`;

      const event: EngagementEventEntity = {
        id: newId('eng'),
        campaignId: campaign?.id ?? null,
        postId: post.id,
        userId: input.userId,
        visitorSessionId: input.visitorSessionId ?? `user_${input.userId}`,
        eventType: 'like',
        shareLinkId: attribution?.shareLinkId ?? null,
        attributedSharerUserId: sharerUserId,
        activeDurationMs: 0,
        visibilityRatio: 1,
        ipHash,
        userAgentHash: uaHash,
        validationStatus: 'valid',
        validationReason: sharerUserId
          ? `Valid authenticated like attributed to sharer ${sharerUserId}`
          : 'Valid authenticated like',
        dedupeKey,
        createdAt: nowIso,
      };
      state.engagementEvents.push(event);

      state.posts.set(post.id, {
        ...post,
        likesCount: post.likesCount + 1,
        updatedAt: nowIso,
      });

      let rewardResult = { createdRewards: [] as unknown[], budgetExhausted: false };
      if (sharerUserId) {
        const aggregate = getOrCreateAggregate(state, campaign?.id ?? post.id, sharerUserId);
        aggregate.validAttributedLikes += 1;
        aggregate.updatedAt = nowIso;
        if (campaign && campaign.rewardEnabled) {
          rewardResult = evaluateMilestonesInState(state, {
            campaignId: campaign.id,
            sharerUserId,
            shareLinkId: attribution?.shareLinkId ?? null,
            aggregate,
          });
        }
      }

      return {
        liked: true,
        likesCount: post.likesCount + 1,
        attributedSharerUserId: sharerUserId,
        createdRewardsCount: rewardResult.createdRewards.length,
        budgetExhausted: rewardResult.budgetExhausted,
      };
    },
  );
}

export async function recordCampaignUnlike(input: {
  campaignId?: string;
  postId?: string;
  userId: string;
  ip: string;
  userAgent: string;
}) {
  const keyTarget = input.campaignId || input.postId || 'unknown';
  return db.runInTransaction(
    [`like:${keyTarget}:${input.userId}`, `target:${keyTarget}`],
    (state) => {
      const { post, campaign } = resolvePostAndCampaign(state, input.postId, input.campaignId);

      if (!isActiveLike(state, post.id, input.userId)) {
        throw new BadRequestError('You have not liked this post');
      }

      const lastLike = [...state.engagementEvents]
        .reverse()
        .find(
          (e) =>
            e.postId === post.id &&
            e.userId === input.userId &&
            e.eventType === 'like' &&
            e.validationStatus === 'valid',
        );

      const nowIso = new Date().toISOString();
      state.engagementEvents.push({
        id: newId('eng'),
        campaignId: campaign?.id ?? null,
        postId: post.id,
        userId: input.userId,
        visitorSessionId: `user_${input.userId}`,
        eventType: 'unlike',
        shareLinkId: lastLike?.shareLinkId ?? null,
        attributedSharerUserId: lastLike?.attributedSharerUserId ?? null,
        activeDurationMs: 0,
        visibilityRatio: 1,
        ipHash: hashSecret(input.ip),
        userAgentHash: hashSecret(input.userAgent),
        validationStatus: 'valid',
        validationReason: 'User removed like',
        dedupeKey: `unlike:${post.id}:${input.userId}:${nowIso}`,
        createdAt: nowIso,
      });

      const nextLikes = Math.max(0, post.likesCount - 1);
      state.posts.set(post.id, {
        ...post,
        likesCount: nextLikes,
        updatedAt: nowIso,
      });

      if (campaign && lastLike?.attributedSharerUserId) {
        const key = `${campaign.id}:${lastLike.attributedSharerUserId}`;
        const aggregate = state.campaignEngagementAggregates.get(key);
        if (aggregate && aggregate.validAttributedLikes > 0) {
          aggregate.validAttributedLikes -= 1;
          aggregate.updatedAt = nowIso;
          state.campaignEngagementAggregates.set(key, aggregate);
          reverseLikeMilestoneIfBelowThresholdInState(
            state,
            campaign.id,
            lastLike.attributedSharerUserId,
            aggregate,
          );
        }
      }

      return { liked: false, likesCount: nextLikes };
    },
  );
}

export async function recordQualifiedView(input: {
  campaignId?: string;
  postId?: string;
  userId?: string;
  visitorSessionId: string;
  shareCode?: string;
  activeDurationMs: number;
  visibilityRatio: number;
  ip: string;
  userAgent: string;
}) {
  const keyTarget = input.campaignId || input.postId || 'unknown';
  return db.runInTransaction([`target:${keyTarget}`], (state) => {
    const { post, campaign } = resolvePostAndCampaign(state, input.postId, input.campaignId);

    const settings = state.platformSettings;
    const nowIso = new Date().toISOString();
    const dateKey = nowIso.slice(0, 10);
    const viewerKey = input.userId ?? input.visitorSessionId;
    const dedupeKey = `view:${post.id}:${viewerKey}:${dateKey}`;
    const ipHash = hashSecret(input.ip);
    const uaHash = hashSecret(input.userAgent);

    const botCheck = isSuspiciousTraffic(state, ipHash, input.userAgent);
    if (botCheck.suspicious) {
      state.engagementEvents.push({
        id: newId('eng'),
        campaignId: campaign?.id ?? null,
        postId: post.id,
        userId: input.userId ?? null,
        visitorSessionId: input.visitorSessionId,
        eventType: 'qualified_view',
        shareLinkId: null,
        attributedSharerUserId: null,
        activeDurationMs: input.activeDurationMs,
        visibilityRatio: input.visibilityRatio,
        ipHash,
        userAgentHash: uaHash,
        validationStatus: 'flagged_suspicious',
        validationReason: botCheck.reason,
        dedupeKey: `${dedupeKey}:flagged:${nowIso}`,
        createdAt: nowIso,
      });
      return { counted: false, status: 'flagged_suspicious' as const, reason: botCheck.reason };
    }

    if (
      input.activeDurationMs < settings.qualifiedViewMinDurationMs ||
      input.visibilityRatio < settings.qualifiedViewMinVisibilityRatio
    ) {
      const reason = `View did not meet active duration (>=${settings.qualifiedViewMinDurationMs}ms) or visibility (>=${settings.qualifiedViewMinVisibilityRatio}) threshold`;
      state.engagementEvents.push({
        id: newId('eng'),
        campaignId: campaign?.id ?? null,
        postId: post.id,
        userId: input.userId ?? null,
        visitorSessionId: input.visitorSessionId,
        eventType: 'qualified_view',
        shareLinkId: null,
        attributedSharerUserId: null,
        activeDurationMs: input.activeDurationMs,
        visibilityRatio: input.visibilityRatio,
        ipHash,
        userAgentHash: uaHash,
        validationStatus: 'rejected_invalid',
        validationReason: reason,
        dedupeKey: `${dedupeKey}:invalid:${nowIso}`,
        createdAt: nowIso,
      });
      return { counted: false, status: 'rejected_invalid' as const, reason };
    }

    if (state.engagementDedupeKeys.has(dedupeKey)) {
      const reason = 'Duplicate view ignored under 1 qualified view per viewer per post per day policy';
      state.engagementEvents.push({
        id: newId('eng'),
        campaignId: campaign?.id ?? null,
        postId: post.id,
        userId: input.userId ?? null,
        visitorSessionId: input.visitorSessionId,
        eventType: 'qualified_view',
        shareLinkId: null,
        attributedSharerUserId: null,
        activeDurationMs: input.activeDurationMs,
        visibilityRatio: input.visibilityRatio,
        ipHash,
        userAgentHash: uaHash,
        validationStatus: 'rejected_duplicate',
        validationReason: reason,
        dedupeKey: `${dedupeKey}:dup:${nowIso}`,
        createdAt: nowIso,
      });
      return { counted: false, status: 'rejected_duplicate' as const, reason };
    }

    state.engagementDedupeKeys.add(dedupeKey);

    const attribution = findValidAttribution(
      state,
      campaign?.id ?? null,
      post.id,
      input.userId,
      input.visitorSessionId,
      input.shareCode,
    );
    const sharerUserId = attribution?.sharerUserId ?? null;

    state.engagementEvents.push({
      id: newId('eng'),
      campaignId: campaign?.id ?? null,
      postId: post.id,
      userId: input.userId ?? null,
      visitorSessionId: input.visitorSessionId,
      eventType: 'qualified_view',
      shareLinkId: attribution?.shareLinkId ?? null,
      attributedSharerUserId: sharerUserId,
      activeDurationMs: input.activeDurationMs,
      visibilityRatio: input.visibilityRatio,
      ipHash,
      userAgentHash: uaHash,
      validationStatus: 'valid',
      validationReason: sharerUserId
        ? `Qualified view attributed to sharer ${sharerUserId}`
        : 'Valid qualified view',
      dedupeKey,
      createdAt: nowIso,
    });

    const nextViews = post.qualifiedViewsCount + 1;
    state.posts.set(post.id, {
      ...post,
      qualifiedViewsCount: nextViews,
      updatedAt: nowIso,
    });

    let createdRewardsCount = 0;
    if (sharerUserId) {
      const aggregate = getOrCreateAggregate(state, campaign?.id ?? post.id, sharerUserId);
      aggregate.validAttributedViews += 1;
      aggregate.updatedAt = nowIso;
      if (campaign && campaign.rewardEnabled) {
        const rewardRes = evaluateMilestonesInState(state, {
          campaignId: campaign.id,
          sharerUserId,
          shareLinkId: attribution?.shareLinkId ?? null,
          aggregate,
        });
        createdRewardsCount = rewardRes.createdRewards.length;
      }
    }

    return {
      counted: true,
      status: 'valid' as const,
      qualifiedViewsCount: nextViews,
      attributedSharerUserId: sharerUserId,
      createdRewardsCount,
    };
  });
}
