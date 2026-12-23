import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { paginate } from '../../shared/response.js';
import type { CommentEntity, EngagementEventEntity, GeoCoordinates } from '../../shared/types.js';
import {
  DEFAULT_FEED_RADIUS_KM,
  haversineDistanceKm,
  resolveFallbackCoordsForLocationIds,
} from '../../shared/geo.js';
import { db, hashSecret, newId } from '../../store/memoryStore.js';
import { hasUnlikedAfterLastLike } from '../campaigns/campaigns.service.js';
import {
  findValidAttribution,
  getOrCreateAggregate,
  isSuspiciousTraffic,
} from '../engagements/engagements.service.js';
import { matchesLocationFilter } from '../locations/locations.service.js';
import { getActiveEligibleBusinessSubscription } from '../subscriptions/subscriptions.service.js';

function hasActivePostLike(postId: string, campaignId: string | null, userId: string): boolean {
  if (campaignId) {
    return !hasUnlikedAfterLastLike(campaignId, userId);
  }
  const events = db.state.engagementEvents.filter(
    (e) =>
      e.postId === postId &&
      e.userId === userId &&
      (e.eventType === 'like' || e.eventType === 'unlike') &&
      e.validationStatus === 'valid',
  );
  if (events.length === 0) return false;
  return events[events.length - 1]?.eventType === 'like';
}

export function listPublicFeedPosts(input: {
  page: number;
  limit: number;
  q?: string;
  category?: string;
  occasion?: string;
  stateId?: string;
  districtId?: string;
  cityId?: string;
  rewardEnabled?: boolean;
  viewerUserId?: string;
  viewerGeo?: GeoCoordinates;
  radiusKm?: number;
}) {
  const query = input.q?.trim().toLowerCase();
  const viewer = input.viewerUserId ? db.state.users.get(input.viewerUserId) : undefined;
  const viewerRadiusKm = input.radiusKm ?? DEFAULT_FEED_RADIUS_KM;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Scheduled campaigns/posts can only auto-publish at startsAt if the business still holds an active subscription.
  for (const [cmpId, cmp] of db.state.campaigns.entries()) {
    if (
      cmp.status === 'scheduled' &&
      new Date(cmp.startsAt).getTime() <= nowMs &&
      (cmp.budgetPaise === 0 || cmp.fundedAt)
    ) {
      const hasSub = Boolean(getActiveEligibleBusinessSubscription(cmp.ownerUserId, cmp.businessId));
      if (hasSub) {
        db.state.campaigns.set(cmpId, { ...cmp, status: 'active', updatedAt: nowIso });
        if (cmp.postId) {
          const scheduledPost = db.state.posts.get(cmp.postId);
          if (scheduledPost && scheduledPost.moderationStatus !== 'removed' && scheduledPost.moderationStatus !== 'hidden') {
            db.state.posts.set(scheduledPost.id, {
              ...scheduledPost,
              isPublished: true,
              updatedAt: nowIso,
            });
          }
        }
      }
    }
  }

  const eligiblePosts = [...db.state.posts.values()]
    .filter(
      (post) =>
        post.isPublished &&
        post.moderationStatus !== 'hidden' &&
        post.moderationStatus !== 'removed',
    )
    .map((post) => {
      const campaign = post.campaignId ? db.state.campaigns.get(post.campaignId) ?? null : null;
      const business = post.businessId ? db.state.businesses.get(post.businessId) ?? null : null;
      const targetCoords =
        post.geoCoordinates ??
        campaign?.geoCoordinates ??
        business?.geoCoordinates ??
        resolveFallbackCoordsForLocationIds(post.targetLocationIds) ??
        (business?.location.cityId
          ? resolveFallbackCoordsForLocationIds([business.location.cityId])
          : null);
      const distanceKm =
        input.viewerGeo && targetCoords
          ? haversineDistanceKm(input.viewerGeo, targetCoords)
          : null;
      const targetRadiusKm = post.targetRadiusKm ?? campaign?.targetRadiusKm ?? DEFAULT_FEED_RADIUS_KM;
      const inBusinessPriorityZone =
        targetRadiusKm === 0 || (distanceKm !== null && distanceKm <= targetRadiusKm);
      const inViewerRadius =
        viewerRadiusKm === 0 || (distanceKm !== null && distanceKm <= viewerRadiusKm);
      return { post, campaign, distanceKm, targetRadiusKm, inBusinessPriorityZone, inViewerRadius };
    })
    .filter(({ post, campaign }) => {
      if (campaign) {
        if (campaign.status !== 'active') return false;
        if (new Date(campaign.endsAt).getTime() < nowMs) return false;
      }
      if (input.rewardEnabled !== undefined && post.rewardEnabled !== input.rewardEnabled) {
        return false;
      }
      if (input.category && post.category.toLowerCase() !== input.category.toLowerCase()) {
        return false;
      }
      if (
        input.occasion &&
        !(post.occasionName ?? '').toLowerCase().includes(input.occasion.toLowerCase())
      ) {
        return false;
      }
      if (
        !matchesLocationFilter(post.targetScope, post.targetLocationIds, {
          stateId: input.stateId,
          districtId: input.districtId,
          cityId: input.cityId,
        })
      ) {
        return false;
      }
      if (query) {
        const haystack = [
          post.title,
          post.caption,
          post.category,
          post.occasionName ?? '',
          post.authorName,
          post.authorHandle,
          post.authorLocationLabel,
          ...post.targetLocationLabels,
          ...post.hashtags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (input.viewerGeo) {
        // Tier 3: inside BOTH viewer's radius & business's selected priority radius
        // Tier 2: inside viewer's nearby radius (default 50 km)
        // Tier 1: inside business's selected priority radius (faster reach selected by business)
        // Tier 0: global discovery (outside both ranges — still visible to all global users!)
        const tier = (item: typeof a) => {
          if (item.inViewerRadius && item.inBusinessPriorityZone) return 3;
          if (item.inViewerRadius) return 2;
          if (item.inBusinessPriorityZone) return 1;
          return 0;
        };
        const tierDiff = tier(b) - tier(a);
        if (tierDiff !== 0) return tierDiff;
        const distA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
        const distB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
        if (distA !== distB) return distA - distB;
        return b.post.createdAt.localeCompare(a.post.createdAt);
      }
      const score = (post: typeof a.post) => {
        if (!viewer) return 0;
        if (viewer.preferredLocation.cityId && post.targetLocationIds.includes(viewer.preferredLocation.cityId)) {
          return 4;
        }
        if (viewer.preferredLocation.districtId && post.targetLocationIds.includes(viewer.preferredLocation.districtId)) {
          return 3;
        }
        if (viewer.preferredLocation.stateId && post.targetLocationIds.includes(viewer.preferredLocation.stateId)) {
          return 2;
        }
        if (post.targetScope === 'all_india') return 1;
        return 0;
      };
      const diff = score(b.post) - score(a.post);
      if (diff !== 0) return diff;
      return b.post.createdAt.localeCompare(a.post.createdAt);
    });

  const paged = paginate(eligiblePosts, input.page, input.limit);

  const items = paged.items.map(({ post, campaign, distanceKm, targetRadiusKm, inBusinessPriorityZone, inViewerRadius }) => {
    const effectiveCap = campaign
      ? Math.min(campaign.allocation.rewardPoolPaise, campaign.maxRewardCapPaise)
      : 0;
    const remainingRewardPoolPaise = campaign
      ? Math.max(0, effectiveCap - campaign.spentRewardPaise - campaign.reservedRewardPaise)
      : 0;
    const hasLiked = input.viewerUserId
      ? hasActivePostLike(post.id, post.campaignId, input.viewerUserId)
      : false;
    const isBookmarked = input.viewerUserId
      ? post.bookmarkedByUserIds.includes(input.viewerUserId)
      : false;

    return {
      id: post.id,
      slug: post.slug,
      campaignId: post.campaignId,
      title: post.title,
      caption: post.caption,
      hashtags: post.hashtags,
      mediaUrl: post.mediaUrl,
      mediaType: post.mediaType,
      ctaText: post.ctaText,
      destinationUrl: post.destinationUrl,
      category: post.category,
      occasionName: post.occasionName,
      isSponsored: post.isSponsored,
      rewardEnabled: post.rewardEnabled,
      rewardRates: campaign?.rewardRates ?? {
        likeRewardPaisePerBlock: 0,
        likeMilestoneSize: 100,
        viewRewardPaisePerBlock: 0,
        viewMilestoneSize: 1000,
      },
      remainingRewardPoolPaise,
      targetScope: post.targetScope,
      targetLocationLabels: post.targetLocationLabels,
      targetRadiusKm,
      distanceKm,
      inBusinessPriorityZone,
      inViewerRadius,
      likesCount: post.likesCount,
      commentsCount: post.commentsCount,
      qualifiedViewsCount: post.qualifiedViewsCount,
      sharesCount: post.sharesCount,
      hasLiked,
      isBookmarked,
      createdAt: post.createdAt,
      endsAt: campaign?.endsAt ?? post.createdAt,
      author: {
        id: post.authorUserId,
        name: post.authorName,
        handle: post.authorHandle,
        avatarUrl: post.authorAvatarUrl,
        locationLabel: post.authorLocationLabel,
      },
    };
  });

  return { items, meta: paged.meta };
}

export function getPublicPostBySlugOrId(idOrSlug: string, viewerUserId?: string) {
  const post = [...db.state.posts.values()].find(
    (p) => (p.id === idOrSlug || p.slug === idOrSlug) && p.isPublished,
  );
  if (!post || post.moderationStatus === 'hidden' || post.moderationStatus === 'removed') {
    throw new NotFoundError('Post not found or no longer available');
  }
  const campaign = post.campaignId ? db.state.campaigns.get(post.campaignId) ?? null : null;
  const business = post.businessId ? db.state.businesses.get(post.businessId) ?? null : null;
  const hasLiked = viewerUserId
    ? hasActivePostLike(post.id, post.campaignId, viewerUserId)
    : false;
  const isBookmarked = viewerUserId ? post.bookmarkedByUserIds.includes(viewerUserId) : false;

  const effectiveCap = campaign
    ? Math.min(campaign.allocation.rewardPoolPaise, campaign.maxRewardCapPaise)
    : 0;
  const remainingRewardPoolPaise = campaign
    ? Math.max(0, effectiveCap - campaign.spentRewardPaise - campaign.reservedRewardPaise)
    : 0;

  return {
    post,
    campaign: campaign
      ? {
          id: campaign.id,
          title: campaign.title,
          description: campaign.description,
          category: campaign.category,
          creativeUrl: campaign.creativeUrl,
          creativeCaption: campaign.creativeCaption,
          ctaText: campaign.ctaText,
          destinationUrl: campaign.destinationUrl,
          startsAt: campaign.startsAt,
          endsAt: campaign.endsAt,
          targetScope: campaign.targetScope,
          targetLocationLabels: campaign.targetLocationLabels,
          rewardEnabled: campaign.rewardEnabled,
          rewardRates: campaign.rewardRates,
          maxRewardCapPaise: campaign.maxRewardCapPaise,
          remainingRewardPoolPaise,
          attributionWindowDays: campaign.attributionWindowDays,
          termsText: campaign.termsText,
          eligibilityRules: campaign.eligibilityRules,
          status: campaign.status,
          isSponsored: campaign.isSponsored,
        }
      : null,
    business: business
      ? {
          id: business.id,
          name: business.name,
          categoryName: business.categoryName,
          logoUrl: business.logoUrl,
          locationLabel: business.location.label,
          verificationStatus: business.verificationStatus,
          websiteUrl: business.websiteUrl,
        }
      : null,
    viewerState: {
      hasLiked,
      isBookmarked,
    },
  };
}

export function toggleBookmarkPost(postId: string, userId: string): { bookmarked: boolean } {
  const post = db.state.posts.get(postId);
  if (!post || !post.isPublished) {
    throw new NotFoundError('Post not found');
  }
  const exists = post.bookmarkedByUserIds.includes(userId);
  const next = exists
    ? post.bookmarkedByUserIds.filter((id) => id !== userId)
    : [...post.bookmarkedByUserIds, userId];

  db.state.posts.set(post.id, {
    ...post,
    bookmarkedByUserIds: next,
    updatedAt: new Date().toISOString(),
  });
  return { bookmarked: !exists };
}

export function listCommentsForPost(postId: string): CommentEntity[] {
  const post = db.state.posts.get(postId);
  if (!post) {
    throw new NotFoundError('Post not found');
  }
  return [...db.state.comments.values()]
    .filter((c) => c.postId === postId && c.status === 'active')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createCommentOnPost(
  postId: string,
  userId: string,
  body: string,
  tracking?: {
    visitorSessionId?: string;
    shareCode?: string;
    refCode?: string;
    ip?: string;
    userAgent?: string;
  },
): CommentEntity {
  const post = db.state.posts.get(postId);
  if (!post || !post.isPublished) {
    throw new NotFoundError('Post not found or not published');
  }
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const ipHash = hashSecret(tracking?.ip || '127.0.0.1');
  const ua = tracking?.userAgent || '';
  const botCheck = isSuspiciousTraffic(db.state, ipHash, ua);
  if (botCheck.suspicious) {
    throw new BadRequestError(botCheck.reason, undefined, 'SUSPICIOUS_ENGAGEMENT');
  }

  const now = new Date().toISOString();
  const attribution = findValidAttribution(
    db.state,
    post.campaignId,
    post.id,
    userId,
    tracking?.visitorSessionId,
    tracking?.shareCode,
    tracking?.refCode,
  );
  const sharerUserId = attribution?.sharerUserId ?? null;

  const comment: CommentEntity = {
    id: newId('cmt'),
    postId: post.id,
    campaignId: post.campaignId,
    userId: user.id,
    userName: user.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim(),
    userHandle: user.handle,
    attributedSharerUserId: sharerUserId,
    shareLinkId: attribution?.shareLinkId ?? null,
    body: body.trim(),
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  db.state.comments.set(comment.id, comment);
  db.state.posts.set(post.id, {
    ...post,
    commentsCount: post.commentsCount + 1,
    updatedAt: now,
  });

  const commentEvent: EngagementEventEntity = {
    id: newId('eng'),
    campaignId: post.campaignId,
    postId: post.id,
    userId: user.id,
    visitorSessionId: tracking?.visitorSessionId ?? `user_${user.id}`,
    eventType: 'comment',
    shareLinkId: attribution?.shareLinkId ?? null,
    attributedSharerUserId: sharerUserId,
    activeDurationMs: 0,
    visibilityRatio: 1,
    ipHash,
    userAgentHash: hashSecret(ua),
    validationStatus: 'valid',
    validationReason: sharerUserId
      ? `Comment attributed to sharer ${sharerUserId} (analytics tracked, no monetary reward)`
      : 'Valid authenticated comment',
    dedupeKey: `comment:${comment.id}`,
    createdAt: now,
  };
  db.state.engagementEvents.push(commentEvent);

  // Comments contribute strictly to engagement analytics, never automatic monetary rewards
  if (sharerUserId) {
    const agg = getOrCreateAggregate(db.state, post.campaignId ?? post.id, sharerUserId);
    agg.validAttributedComments = (agg.validAttributedComments ?? 0) + 1;
    agg.updatedAt = now;
  }

  return comment;
}

export function deleteComment(commentId: string, actorUserId: string, actorRole: string): { removed: boolean } {
  const comment = db.state.comments.get(commentId);
  if (!comment) {
    throw new NotFoundError('Comment not found');
  }
  if (actorRole !== 'admin' && comment.userId !== actorUserId) {
    throw new ForbiddenError('You can only delete your own comments');
  }
  if (comment.status === 'removed') {
    return { removed: true };
  }

  const now = new Date().toISOString();
  db.state.comments.set(comment.id, {
    ...comment,
    status: 'removed',
    updatedAt: now,
  });
  const post = db.state.posts.get(comment.postId);
  if (post && post.commentsCount > 0) {
    db.state.posts.set(post.id, {
      ...post,
      commentsCount: post.commentsCount - 1,
      updatedAt: now,
    });
  }
  return { removed: true };
}

export function listMyBusinessPosts(actorUserId: string) {
  const business = [...db.state.businesses.values()].find((b) => b.ownerUserId === actorUserId) ?? null;
  return [...db.state.posts.values()]
    .filter(
      (p) =>
        p.authorUserId === actorUserId ||
        (business ? p.businessId === business.id : false),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateMyBusinessPost(
  postId: string,
  actorUserId: string,
  patch: {
    title?: string;
    caption?: string;
    ctaText?: string;
    destinationUrl?: string;
    isPublished?: boolean;
  },
) {
  const post = db.state.posts.get(postId);
  if (!post) {
    throw new NotFoundError('Post not found');
  }
  const business = post.businessId ? db.state.businesses.get(post.businessId) : null;
  if (post.authorUserId !== actorUserId && business?.ownerUserId !== actorUserId) {
    throw new ForbiddenError('You can only edit your own posts');
  }
  if (post.moderationStatus === 'removed') {
    throw new BadRequestError('Posts removed by moderation cannot be edited or republished');
  }

  // Require active subscription to edit or publish posts
  const activeSub = getActiveEligibleBusinessSubscription(actorUserId, post.businessId);
  if (!activeSub) {
    throw new ForbiddenError(
      'An active business subscription is required to edit or publish posts.',
      'SUBSCRIPTION_EXPIRED',
    );
  }

  const now = new Date().toISOString();
  const updated = {
    ...post,
    ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
    ...(patch.caption !== undefined ? { caption: patch.caption.trim() } : {}),
    ...(patch.ctaText !== undefined ? { ctaText: patch.ctaText.trim() } : {}),
    ...(patch.destinationUrl !== undefined ? { destinationUrl: patch.destinationUrl.trim() } : {}),
    ...(patch.isPublished !== undefined ? { isPublished: patch.isPublished } : {}),
    updatedAt: now,
  };
  db.state.posts.set(postId, updated);

  if (post.campaignId) {
    const cmp = db.state.campaigns.get(post.campaignId);
    if (cmp && cmp.ownerUserId === actorUserId) {
      db.state.campaigns.set(cmp.id, {
        ...cmp,
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.caption !== undefined ? { creativeCaption: patch.caption.trim() } : {}),
        ...(patch.ctaText !== undefined ? { ctaText: patch.ctaText.trim() } : {}),
        ...(patch.destinationUrl !== undefined ? { destinationUrl: patch.destinationUrl.trim() } : {}),
        ...(patch.isPublished !== undefined
          ? { status: patch.isPublished ? 'active' : 'paused' }
          : {}),
        updatedAt: now,
      });
    }
  }
  return updated;
}

export function deleteMyBusinessPost(postId: string, actorUserId: string): { deleted: boolean; id: string } {
  const post = db.state.posts.get(postId);
  if (!post) {
    throw new NotFoundError('Post not found');
  }
  const business = post.businessId ? db.state.businesses.get(post.businessId) : null;
  if (post.authorUserId !== actorUserId && business?.ownerUserId !== actorUserId) {
    throw new ForbiddenError('You can only delete your own posts');
  }

  db.state.posts.delete(postId);
  for (const [cmtId, cmt] of db.state.comments.entries()) {
    if (cmt.postId === postId) db.state.comments.delete(cmtId);
  }
  if (post.campaignId) {
    const cmp = db.state.campaigns.get(post.campaignId);
    if (cmp && cmp.ownerUserId === actorUserId && cmp.postId === postId) {
      db.state.campaigns.set(cmp.id, {
        ...cmp,
        postId: null,
        status: cmp.status === 'active' ? 'paused' : cmp.status,
        updatedAt: new Date().toISOString(),
      });
    }
  }
  return { deleted: true, id: postId };
}
