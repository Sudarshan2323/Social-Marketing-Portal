import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { calculateCampaignAllocation } from '../../shared/currency.js';
import type { CampaignEntity, CampaignLedgerEntity, GeoCoordinates, PostEntity, TargetScope } from '../../shared/types.js';
import { DEFAULT_FEED_RADIUS_KM, resolveFallbackCoordsForLocationIds } from '../../shared/geo.js';
import { buildPostSlug, db, newId } from '../../store/memoryStore.js';
import { assertBusinessOwnership, getBusinessByOwnerId } from '../businesses/businesses.service.js';
import { creditBusinessWalletInState } from '../businesses/businessWallet.service.js';
import { createNotification } from '../notifications/notifications.service.js';
import { requireActiveBusinessSubscription } from '../subscriptions/subscriptions.service.js';

function resolveTargetLocationLabels(targetScope: TargetScope, targetLocationIds: string[]): string[] {
  if (targetScope === 'all_india') return ['All India'];
  return targetLocationIds
    .map((id) => db.state.locations.get(id)?.name)
    .filter((name): name is string => Boolean(name));
}

export function previewCampaignAllocation(input: {
  budgetPaise: number;
  maxRewardCapPaise?: number;
  likeRewardPaisePerBlock?: number;
  viewRewardPaisePerBlock?: number;
}) {
  const settings = db.state.platformSettings;
  const allocation = calculateCampaignAllocation(
    input.budgetPaise,
    settings.campaignAllocationPercents,
  );
  const effectiveMaxCap = Math.min(
    input.maxRewardCapPaise ?? allocation.rewardPoolPaise,
    allocation.rewardPoolPaise,
  );

  return {
    allocation,
    percents: settings.campaignAllocationPercents,
    maxRewardExposurePaise: effectiveMaxCap,
    rates: {
      likeRewardPaisePerBlock: input.likeRewardPaisePerBlock ?? settings.defaultLikeRewardPaisePerBlock,
      likeMilestoneSize: settings.defaultLikeMilestoneSize,
      viewRewardPaisePerBlock: input.viewRewardPaisePerBlock ?? settings.defaultViewRewardPaisePerBlock,
      viewMilestoneSize: settings.defaultViewMilestoneSize,
    },
    refundPolicy:
      'Unused funded reward pool funds (after settling pending/approved rewards) are eligible for refund upon campaign completion or cancellation.',
  };
}

export function createCampaign(
  actorUserId: string,
  actorRole: string,
  input: {
    businessId?: string;
    title: string;
    description: string;
    category: string;
    occasionId?: string | null;
    creativeId?: string | null;
    creativeUrl?: string;
    creativeCaption?: string;
    ctaText: string;
    destinationUrl?: string;
    startsAt: string;
    endsAt: string;
    targetScope: TargetScope;
    targetLocationIds: string[];
    targetRadiusKm?: number;
    geoCoordinates?: GeoCoordinates | null;
    rewardEnabled: boolean;
    budgetPaise: number;
    maxRewardCapPaise?: number;
    likeRewardPaisePerBlock?: number;
    viewRewardPaisePerBlock?: number;
    attributionWindowDays?: number;
    termsText?: string;
    eligibilityRules?: string;
  },
): { campaign: CampaignEntity; post: PostEntity } {
  const business = input.businessId
    ? assertBusinessOwnership(input.businessId, actorUserId, actorRole)
    : getBusinessByOwnerId(actorUserId);

  if (!business) {
    throw new NotFoundError('Create your business profile before creating campaigns');
  }

  requireActiveBusinessSubscription(actorUserId, business.id);

  if (new Date(input.endsAt).getTime() <= new Date(input.startsAt).getTime()) {
    throw new BadRequestError('Campaign end date must be after start date');
  }

  if (input.targetScope !== 'all_india' && input.targetLocationIds.length === 0) {
    throw new BadRequestError('Select at least one target location for regional targeting');
  }

  for (const locId of input.targetLocationIds) {
    const loc = db.state.locations.get(locId);
    if (!loc || !loc.isActive) {
      throw new BadRequestError(`Invalid or inactive target location: ${locId}`);
    }
  }

  const creative = input.creativeId ? db.state.generatedCreatives.get(input.creativeId) : null;
  if (creative && creative.businessId !== business.id) {
    throw new ForbiddenError('You cannot attach another business creative');
  }

  const mediaUrl = creative?.generatedImageUrl || input.creativeUrl || business.logoUrl || '';
  if (!mediaUrl) {
    throw new BadRequestError('Please select a creative from Studio or provide a creative URL');
  }

  const settings = db.state.platformSettings;
  const budgetPaise = input.rewardEnabled ? Math.max(input.budgetPaise, 10000) : input.budgetPaise;
  const allocation = calculateCampaignAllocation(budgetPaise, settings.campaignAllocationPercents);
  const maxRewardCapPaise = Math.min(
    input.maxRewardCapPaise ?? allocation.rewardPoolPaise,
    allocation.rewardPoolPaise,
  );

  const now = new Date().toISOString();
  const campaignId = newId('cmp');
  const postId = newId('pst');
  const targetLocationLabels = resolveTargetLocationLabels(input.targetScope, input.targetLocationIds);
  const targetRadiusKm =
    input.targetRadiusKm !== undefined
      ? input.targetRadiusKm
      : input.targetScope === 'all_india'
        ? 0
        : DEFAULT_FEED_RADIUS_KM;
  const resolvedGeoCoords =
    input.geoCoordinates ??
    business.geoCoordinates ??
    resolveFallbackCoordsForLocationIds(input.targetLocationIds) ??
    resolveFallbackCoordsForLocationIds(
      [business.location.cityId, business.location.stateId].filter((x): x is string => Boolean(x)),
    );

  // Direct publishing for business owners with active subscriptions (no manual admin approval gate).
  // Future startsAt schedules the post until start time; funded reward campaigns activate on payment validation.
  const startsInFuture = new Date(input.startsAt).getTime() > Date.now() + 60_000;
  const initialStatus =
    budgetPaise === 0 ? (startsInFuture ? 'scheduled' : 'active') : 'draft';

  const campaign: CampaignEntity = {
    id: campaignId,
    businessId: business.id,
    ownerUserId: business.ownerUserId,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category.trim(),
    occasionId: input.occasionId ?? null,
    creativeId: creative?.id ?? null,
    creativeUrl: mediaUrl,
    creativeCaption: (input.creativeCaption || creative?.generatedCaption || input.description).trim(),
    ctaText: input.ctaText.trim(),
    destinationUrl: (input.destinationUrl ?? business.websiteUrl ?? '').trim(),
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    targetScope: input.targetScope,
    targetLocationIds: input.targetScope === 'all_india' ? [] : input.targetLocationIds,
    targetLocationLabels,
    geoCoordinates: resolvedGeoCoords,
    targetRadiusKm,
    rewardEnabled: input.rewardEnabled,
    budgetPaise,
    maxRewardCapPaise,
    allocation,
    spentRewardPaise: 0,
    reservedRewardPaise: 0,
    rewardRates: {
      likeRewardPaisePerBlock: input.likeRewardPaisePerBlock ?? settings.defaultLikeRewardPaisePerBlock,
      likeMilestoneSize: settings.defaultLikeMilestoneSize,
      viewRewardPaisePerBlock: input.viewRewardPaisePerBlock ?? settings.defaultViewRewardPaisePerBlock,
      viewMilestoneSize: settings.defaultViewMilestoneSize,
    },
    attributionWindowDays: input.attributionWindowDays ?? settings.defaultAttributionWindowDays,
    termsText:
      input.termsText?.trim() ||
      'Rewards accrue only on verified platform likes and qualified active views attributed through valid single-level share links.',
    eligibilityRules:
      input.eligibilityRules?.trim() ||
      'Unique authenticated users only; 1 qualified view per user per campaign per day; self-referrals excluded.',
    status: initialStatus,
    isSponsored: true,
    moderationReason: null,
    postId,
    fundedAt: budgetPaise === 0 ? now : null,
    createdAt: now,
    updatedAt: now,
  };

  const ownerUser = db.state.users.get(business.ownerUserId);
  const authorDisplayName = ownerUser
    ? ownerUser.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim()
    : business.name;
  const occasionEntity = input.occasionId ? db.state.occasions.get(input.occasionId) : null;

  const post: PostEntity = {
    id: postId,
    slug: buildPostSlug(campaign.title, postId),
    campaignId: campaign.id,
    businessId: business.id,
    authorUserId: business.ownerUserId,
    authorName: authorDisplayName,
    authorHandle: ownerUser?.handle ?? 'creator',
    authorAvatarUrl: ownerUser?.avatarUrl ?? null,
    authorLocationLabel: ownerUser?.preferredLocation.label ?? business.location.label,
    occasionName: occasionEntity?.name ?? input.category,
    title: campaign.title,
    caption: campaign.creativeCaption,
    hashtags: [`#${input.category.replace(/[^a-zA-Z0-9]/g, '')}`, '#PracharSetu'],
    mediaUrl: campaign.creativeUrl,
    mediaType: 'image',
    ctaText: campaign.ctaText,
    destinationUrl: campaign.destinationUrl,
    category: campaign.category,
    isSponsored: true,
    rewardEnabled: campaign.rewardEnabled,
    targetScope: campaign.targetScope,
    targetLocationIds: campaign.targetLocationIds,
    targetLocationLabels: campaign.targetLocationLabels,
    geoCoordinates: campaign.geoCoordinates ?? null,
    targetRadiusKm: campaign.targetRadiusKm ?? DEFAULT_FEED_RADIUS_KM,
    likesCount: 0,
    commentsCount: 0,
    qualifiedViewsCount: 0,
    sharesCount: 0,
    bookmarkedByUserIds: [],
    isPublished: initialStatus === 'active',
    moderationStatus: 'active',
    moderationReason: null,
    moderatedByAdminId: null,
    moderatedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  db.state.campaigns.set(campaign.id, campaign);
  db.state.posts.set(post.id, post);

  if (creative) {
    db.state.generatedCreatives.set(creative.id, {
      ...creative,
      status: 'attached',
      attachedCampaignId: campaign.id,
      updatedAt: now,
    });
  }

  return { campaign, post };
}

export function listBusinessCampaigns(actorUserId: string, actorRole: string, businessId?: string): CampaignEntity[] {
  const business = businessId
    ? assertBusinessOwnership(businessId, actorUserId, actorRole)
    : getBusinessByOwnerId(actorUserId);
  if (!business) {
    return [];
  }
  return [...db.state.campaigns.values()]
    .filter((c) => c.businessId === business.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getOwnedCampaignDetail(campaignId: string, actorUserId: string, actorRole: string) {
  const campaign = db.state.campaigns.get(campaignId);
  if (!campaign) {
    throw new NotFoundError('Campaign not found');
  }
  if (actorRole !== 'admin' && campaign.ownerUserId !== actorUserId) {
    throw new ForbiddenError('You cannot read or manage another business campaign');
  }

  const post = campaign.postId ? db.state.posts.get(campaign.postId) ?? null : null;
  const ledger = db.state.campaignLedgers
    .filter((l) => l.campaignId === campaign.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const aggregates = [...db.state.campaignEngagementAggregates.values()].filter(
    (a) => a.campaignId === campaign.id,
  );
  const effectiveCap = Math.min(campaign.allocation.rewardPoolPaise, campaign.maxRewardCapPaise);
  const availableRewardBalancePaise = Math.max(
    0,
    effectiveCap - campaign.spentRewardPaise - campaign.reservedRewardPaise,
  );

  return {
    campaign,
    post,
    ledger,
    aggregates,
    budgetSummary: {
      fundedPaise: campaign.fundedAt ? campaign.budgetPaise : 0,
      rewardPoolPaise: campaign.allocation.rewardPoolPaise,
      maxRewardCapPaise: campaign.maxRewardCapPaise,
      spentRewardPaise: campaign.spentRewardPaise,
      reservedPendingLiabilityPaise: campaign.reservedRewardPaise,
      availableRewardBalancePaise,
      refundEligiblePaise:
        campaign.fundedAt && (campaign.status === 'completed' || campaign.status === 'paused')
          ? availableRewardBalancePaise
          : 0,
    },
  };
}

export function updateOwnedCampaign(
  campaignId: string,
  actorUserId: string,
  actorRole: string,
  patch: {
    title?: string;
    description?: string;
    ctaText?: string;
    destinationUrl?: string;
    status?: 'paused' | 'active' | 'scheduled' | 'completed';
  },
): CampaignEntity {
  const campaign = db.state.campaigns.get(campaignId);
  if (!campaign) {
    throw new NotFoundError('Campaign not found');
  }
  if (actorRole !== 'business' || campaign.ownerUserId !== actorUserId) {
    throw new ForbiddenError('Only the owning business account can edit or publish this campaign');
  }

  // Enforce active subscription for editing or publishing/scheduling campaigns
  requireActiveBusinessSubscription(actorUserId, campaign.businessId);

  if (patch.status === 'active') {
    if (!campaign.fundedAt && campaign.budgetPaise > 0) {
      throw new BadRequestError('Fund the campaign before activating it');
    }
    if (campaign.status === 'rejected') {
      throw new BadRequestError('Campaign removed by moderation cannot be reactivated directly');
    }
  }

  const now = new Date().toISOString();
  const updated: CampaignEntity = {
    ...campaign,
    ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
    ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
    ...(patch.ctaText !== undefined ? { ctaText: patch.ctaText.trim() } : {}),
    ...(patch.destinationUrl !== undefined ? { destinationUrl: patch.destinationUrl.trim() } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    updatedAt: now,
  };
  db.state.campaigns.set(campaign.id, updated);

  if (updated.postId) {
    const post = db.state.posts.get(updated.postId);
    if (post) {
      db.state.posts.set(post.id, {
        ...post,
        title: updated.title,
        ctaText: updated.ctaText,
        destinationUrl: updated.destinationUrl,
        isPublished: updated.status === 'active',
        updatedAt: now,
      });
    }
  }

  return updated;
}

export function publishOwnedCampaign(
  campaignId: string,
  actorUserId: string,
  actorRole: string,
): { campaign: CampaignEntity; post: PostEntity | null } {
  const updated = updateOwnedCampaign(campaignId, actorUserId, actorRole, { status: 'active' });
  const post = updated.postId ? db.state.posts.get(updated.postId) ?? null : null;
  return { campaign: updated, post };
}

export async function requestUnusedCampaignRefund(
  campaignId: string,
  actorUserId: string,
  actorRole: string,
): Promise<{ refundedPaise: number; campaign: CampaignEntity; ledgerEntry: CampaignLedgerEntity }> {
  return db.runInTransaction([`campaign:${campaignId}`], (state) => {
    const campaign = state.campaigns.get(campaignId);
    if (!campaign) {
      throw new NotFoundError('Campaign not found');
    }
    if (actorRole !== 'admin' && campaign.ownerUserId !== actorUserId) {
      throw new ForbiddenError('You cannot refund another business campaign');
    }
    if (!campaign.fundedAt) {
      throw new BadRequestError('Campaign is not funded');
    }
    if (campaign.status === 'active') {
      throw new BadRequestError('Pause or complete the campaign before requesting a reward pool refund');
    }

    const effectivePool = Math.min(campaign.allocation.rewardPoolPaise, campaign.maxRewardCapPaise);
    const refundablePaise = Math.max(
      0,
      effectivePool - campaign.spentRewardPaise - campaign.reservedRewardPaise,
    );
    if (refundablePaise <= 0) {
      throw new BadRequestError('No unused reward pool balance is available for refund');
    }

    const now = new Date().toISOString();
    const updatedCampaign: CampaignEntity = {
      ...campaign,
      allocation: {
        ...campaign.allocation,
        rewardPoolPaise: campaign.allocation.rewardPoolPaise - refundablePaise,
      },
      status: 'completed',
      updatedAt: now,
    };
    state.campaigns.set(campaign.id, updatedCampaign);

    if (updatedCampaign.postId) {
      const post = state.posts.get(updatedCampaign.postId);
      if (post) {
        state.posts.set(post.id, { ...post, isPublished: false, updatedAt: now });
      }
    }

    const ledgerEntry: CampaignLedgerEntity = {
      id: newId('cleg'),
      campaignId: campaign.id,
      businessId: campaign.businessId,
      type: 'refund',
      amountPaise: -refundablePaise,
      rewardPoolAvailableAfterPaise: 0,
      referenceId: campaign.id,
      actorUserId,
      reason: 'Unused reward pool balance refunded to Business Rupee Wallet upon campaign completion',
      idempotencyKey: `refund:${campaign.id}:${now}`,
      createdAt: now,
    };
    state.campaignLedgers.unshift(ledgerEntry);

    creditBusinessWalletInState(state, {
      businessId: campaign.businessId,
      actorUserId,
      amountPaise: refundablePaise,
      type: 'credit_campaign_refund',
      referenceType: 'campaign',
      referenceId: campaign.id,
      reason: `Unused reward pool refunded from "${campaign.title}"`,
      idempotencyKey: `camp-refund-wallet:${campaign.id}`,
    });

    createNotification({
      userId: campaign.ownerUserId,
      type: 'campaign_budget',
      title: `Refund Credited to Wallet: ${campaign.title}`,
      message: `Unused reward pool of ₹${(refundablePaise / 100).toFixed(2)} has been safely credited back to your Business Rupee Wallet.`,
      link: `/business/campaigns`,
    });

    return { refundedPaise: refundablePaise, campaign: updatedCampaign, ledgerEntry };
  });
}

export function getPublicCampaignDetails(campaignId: string, viewerUserId?: string) {
  const campaign = db.state.campaigns.get(campaignId);
  if (!campaign || !['active', 'paused', 'completed', 'budget_exhausted'].includes(campaign.status)) {
    throw new NotFoundError('Campaign not available');
  }
  const business = db.state.businesses.get(campaign.businessId);
  const post = campaign.postId ? db.state.posts.get(campaign.postId) ?? null : null;

  const hasLiked = viewerUserId
    ? db.state.engagementEvents.some(
        (e) =>
          e.campaignId === campaign.id &&
          e.userId === viewerUserId &&
          e.eventType === 'like' &&
          e.validationStatus === 'valid',
      ) &&
      !hasUnlikedAfterLastLike(campaign.id, viewerUserId)
    : false;

  const effectiveCap = Math.min(campaign.allocation.rewardPoolPaise, campaign.maxRewardCapPaise);
  const remainingRewardPoolPaise = Math.max(
    0,
    effectiveCap - campaign.spentRewardPaise - campaign.reservedRewardPaise,
  );

  return {
    campaign: {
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
    },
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
    post,
    viewerState: {
      hasLiked,
    },
  };
}

export function hasUnlikedAfterLastLike(campaignId: string, userId: string): boolean {
  const userLikeEvents = db.state.engagementEvents.filter(
    (e) =>
      e.campaignId === campaignId &&
      e.userId === userId &&
      (e.eventType === 'like' || e.eventType === 'unlike') &&
      e.validationStatus === 'valid',
  );
  if (userLikeEvents.length === 0) return true;
  const last = userLikeEvents[userLikeEvents.length - 1];
  return last?.eventType !== 'like';
}
