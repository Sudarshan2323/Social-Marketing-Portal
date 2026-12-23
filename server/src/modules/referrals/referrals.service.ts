import { BadRequestError, NotFoundError } from '../../shared/errors.js';
import type { ReferralAttributionEntity, ShareLinkEntity } from '../../shared/types.js';
import { createTrackingCode, db, newId } from '../../store/memoryStore.js';
import { createNotification } from '../notifications/notifications.service.js';

export function createOrGetShareLink(
  userId: string,
  target: string | { campaignId?: string; postId?: string },
): ShareLinkEntity {
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User account not found');
  }

  const campaignIdParam = typeof target === 'string' ? target : target.campaignId;
  const postIdParam = typeof target === 'string' ? undefined : target.postId;

  let post = postIdParam ? db.state.posts.get(postIdParam) ?? null : null;
  let campaign = campaignIdParam ? db.state.campaigns.get(campaignIdParam) ?? null : null;

  if (!post && campaign?.postId) {
    post = db.state.posts.get(campaign.postId) ?? null;
  }
  if (!campaign && post?.campaignId) {
    campaign = db.state.campaigns.get(post.campaignId) ?? null;
  }

  if (!post && !campaign) {
    throw new NotFoundError('Target post or campaign not found');
  }
  if (post && !post.isPublished) {
    throw new BadRequestError('Share links can only be created for published posts');
  }
  if (campaign && campaign.status !== 'active') {
    throw new BadRequestError('Share links can only be created for active campaigns');
  }

  const ownerId = campaign?.ownerUserId ?? post?.authorUserId;
  if (ownerId === userId) {
    throw new BadRequestError('Business owners cannot earn referral rewards on their own posts');
  }

  const resolvedCampaignId = campaign?.id ?? post?.id ?? '';
  const resolvedPostId = post?.id ?? campaign?.postId ?? '';
  const resolvedPostSlug = post?.slug ?? resolvedPostId;
  const nowIso = new Date().toISOString();

  const existing = [...db.state.shareLinks.values()].find(
    (s) =>
      s.sharerUserId === userId &&
      ((resolvedCampaignId && s.campaignId === resolvedCampaignId) ||
        (resolvedPostId && s.postId === resolvedPostId)) &&
      s.status === 'active' &&
      s.expiresAt > nowIso,
  );
  if (existing) {
    return existing;
  }

  const windowDays =
    campaign?.attributionWindowDays || db.state.platformSettings.defaultAttributionWindowDays;
  const expiresAt = new Date(Date.now() + windowDays * 24 * 60 * 60 * 1000).toISOString();

  const shareLink: ShareLinkEntity = {
    id: newId('shr'),
    code: createTrackingCode(),
    referralCode: user.referralCode,
    campaignId: resolvedCampaignId,
    postId: resolvedPostId,
    postSlug: resolvedPostSlug,
    sharerUserId: userId,
    attributionWindowDays: windowDays,
    expiresAt,
    status: 'active',
    clicksCount: 0,
    uniqueVisitorsCount: 0,
    createdAt: nowIso,
  };
  db.state.shareLinks.set(shareLink.id, shareLink);

  if (post) {
    db.state.posts.set(post.id, {
      ...post,
      sharesCount: post.sharesCount + 1,
      updatedAt: nowIso,
    });
  }

  return shareLink;
}

export function recordReferralVisit(input: {
  code: string;
  refCode?: string;
  visitorSessionId: string;
  viewerUserId?: string;
}): {
  valid: boolean;
  campaignId: string | null;
  postId: string | null;
  status: 'attributed' | 'visit_recorded' | 'expired' | 'invalid' | 'rejected';
  reason: string;
  attribution: ReferralAttributionEntity | null;
} {
  const shareLink = [...db.state.shareLinks.values()].find((s) => s.code === input.code);
  if (!shareLink) {
    return {
      valid: false,
      campaignId: null,
      postId: null,
      status: 'invalid',
      reason: 'Share link token not found',
      attribution: null,
    };
  }
  if (input.refCode && shareLink.referralCode && shareLink.referralCode !== input.refCode) {
    return {
      valid: false,
      campaignId: shareLink.campaignId,
      postId: shareLink.postId || null,
      status: 'invalid',
      reason: 'Referral code does not match share link',
      attribution: null,
    };
  }

  const nowIso = new Date().toISOString();
  const campaign = db.state.campaigns.get(shareLink.campaignId);
  const post = shareLink.postId ? db.state.posts.get(shareLink.postId) : null;
  const isActiveTarget = campaign ? campaign.status === 'active' : Boolean(post?.isPublished);
  if (!isActiveTarget) {
    return {
      valid: false,
      campaignId: shareLink.campaignId,
      postId: shareLink.postId || null,
      status: 'invalid',
      reason: 'Target post or campaign is not active',
      attribution: null,
    };
  }

  if (shareLink.status !== 'active' || shareLink.expiresAt <= nowIso) {
    if (shareLink.status === 'active' && shareLink.expiresAt <= nowIso) {
      db.state.shareLinks.set(shareLink.id, { ...shareLink, status: 'expired' });
    }
    const rejected: ReferralAttributionEntity = {
      id: newId('attr'),
      shareLinkId: shareLink.id,
      shareCode: shareLink.code,
      referralCode: shareLink.referralCode,
      campaignId: shareLink.campaignId,
      postId: shareLink.postId,
      sharerUserId: shareLink.sharerUserId,
      visitorSessionId: input.visitorSessionId,
      attributedUserId: input.viewerUserId ?? null,
      status: 'expired',
      decisionReason: 'Share link attribution window has expired',
      expiresAt: shareLink.expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.state.referralAttributions.set(rejected.id, rejected);
    return {
      valid: false,
      campaignId: shareLink.campaignId,
      postId: shareLink.postId || null,
      status: 'expired',
      reason: 'Share link has expired and cannot attribute rewards',
      attribution: rejected,
    };
  }

  // Self-click cannot generate attribution
  if (input.viewerUserId && input.viewerUserId === shareLink.sharerUserId) {
    return {
      valid: false,
      campaignId: shareLink.campaignId,
      postId: shareLink.postId || null,
      status: 'rejected',
      reason: 'Self-referral visits are excluded from attribution',
      attribution: null,
    };
  }

  // First-valid-referral attribution per user per campaign/post
  const existingForVisitor = [...db.state.referralAttributions.values()].find(
    (a) =>
      (a.campaignId === shareLink.campaignId || (shareLink.postId && a.postId === shareLink.postId)) &&
      ((input.viewerUserId && a.attributedUserId === input.viewerUserId) ||
        a.visitorSessionId === input.visitorSessionId),
  );

  const isNewVisitor = !existingForVisitor;
  db.state.shareLinks.set(shareLink.id, {
    ...shareLink,
    clicksCount: shareLink.clicksCount + 1,
    uniqueVisitorsCount: shareLink.uniqueVisitorsCount + (isNewVisitor ? 1 : 0),
  });

  if (existingForVisitor) {
    if (
      input.viewerUserId &&
      !existingForVisitor.attributedUserId &&
      existingForVisitor.sharerUserId !== input.viewerUserId &&
      existingForVisitor.expiresAt > nowIso
    ) {
      const upgraded: ReferralAttributionEntity = {
        ...existingForVisitor,
        attributedUserId: input.viewerUserId,
        status: 'attributed',
        decisionReason: 'Visitor attributed on authenticated visit',
        updatedAt: nowIso,
      };
      db.state.referralAttributions.set(upgraded.id, upgraded);
      return {
        valid: true,
        campaignId: shareLink.campaignId,
        postId: shareLink.postId || null,
        status: 'attributed',
        reason: upgraded.decisionReason,
        attribution: upgraded,
      };
    }

    return {
      valid: true,
      campaignId: shareLink.campaignId,
      postId: shareLink.postId || null,
      status: existingForVisitor.status === 'attributed' ? 'attributed' : 'visit_recorded',
      reason: 'First-valid-referral attribution preserved for this campaign (duplicate attribution prevented)',
      attribution: existingForVisitor,
    };
  }

  const attr: ReferralAttributionEntity = {
    id: newId('attr'),
    shareLinkId: shareLink.id,
    shareCode: shareLink.code,
    referralCode: shareLink.referralCode,
    campaignId: shareLink.campaignId,
    postId: shareLink.postId,
    sharerUserId: shareLink.sharerUserId,
    visitorSessionId: input.visitorSessionId,
    attributedUserId: input.viewerUserId ?? null,
    status: input.viewerUserId ? 'attributed' : 'visit_recorded',
    decisionReason: input.viewerUserId
      ? 'Authenticated visitor attributed to sharer'
      : 'Anonymous referral visit recorded; awaiting login/registration',
    expiresAt: shareLink.expiresAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.state.referralAttributions.set(attr.id, attr);

  createNotification({
    userId: shareLink.sharerUserId,
    type: 'referral_activity',
    title: 'New Referral Click',
    message: `Someone visited "${post?.title ?? campaign?.title ?? 'Shared Post'}" via your share link.`,
    link: '/referrals',
  });

  return {
    valid: true,
    campaignId: shareLink.campaignId,
    postId: shareLink.postId || null,
    status: attr.status as 'attributed' | 'visit_recorded',
    reason: attr.decisionReason,
    attribution: attr,
  };
}

export function listMyReferrals(userId: string) {
  const links = [...db.state.shareLinks.values()]
    .filter((s) => s.sharerUserId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const attributions = [...db.state.referralAttributions.values()].filter(
    (a) => a.sharerUserId === userId,
  );

  const aggregates = [...db.state.campaignEngagementAggregates.values()].filter(
    (agg) => agg.sharerUserId === userId,
  );

  const rewards = [...db.state.rewardTransactions.values()].filter((r) => r.userId === userId);

  return links.map((link) => {
    const campaign = db.state.campaigns.get(link.campaignId);
    const post = link.postId ? db.state.posts.get(link.postId) : null;
    const linkAttrs = attributions.filter((a) => a.shareLinkId === link.id);
    const agg = aggregates.find((a) => a.campaignId === link.campaignId);
    const linkRewards = rewards.filter((r) => r.campaignId === link.campaignId);
    const slug = link.postSlug || post?.slug || link.postId || link.campaignId;
    const sharePath = `/post/${slug}?ref=${link.referralCode}&share=${link.code}`;

    return {
      ...link,
      postSlug: slug,
      sharePath,
      campaignTitle: campaign?.title ?? post?.title ?? 'Shared Post',
      campaignStatus: campaign?.status ?? (post?.isPublished ? 'active' : 'completed'),
      rewardEnabled: campaign?.rewardEnabled ?? false,
      rewardRates: campaign?.rewardRates ?? null,
      attributedRegistrations: linkAttrs.filter((a) => a.status === 'attributed').length,
      validAttributedLikes: agg?.validAttributedLikes ?? 0,
      validAttributedComments: agg?.validAttributedComments ?? 0,
      validAttributedViews: agg?.validAttributedViews ?? 0,
      totalRewardsPaise: linkRewards
        .filter((r) => !['rejected', 'reversed', 'expired'].includes(r.status))
        .reduce((acc, r) => acc + r.amountPaise, 0),
    };
  });
}
