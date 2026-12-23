export type UserRole = 'public' | 'business' | 'admin';
export type AccountStatus = 'active' | 'pending_verification' | 'suspended';

export type LocationLevel = 'country' | 'state' | 'district' | 'taluka' | 'city';

export type BusinessVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type CreativeOutputType = 'image_standard' | 'image_premium' | 'caption' | 'video_short';
export type CreativeDimension = '1:1' | '4:5' | '16:9' | '9:16';
export type PosterIntent = 'wishing' | 'thank_you' | 'celebration' | 'promotion';

export type SubscriptionStatus =
  | 'pending_validation'
  | 'pending_approval'
  | 'active'
  | 'expired'
  | 'cancelled'
  | 'rejected';
export type TokenRolloverPolicy = 'expire' | 'rollover';

export type CampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'pending_approval'
  | 'approved'
  | 'active'
  | 'paused'
  | 'budget_exhausted'
  | 'completed'
  | 'rejected';

export type TargetScope = 'all_india' | 'states' | 'districts' | 'cities';

export type RewardStatus =
  | 'estimated'
  | 'pending_review'
  | 'approved'
  | 'available'
  | 'withdrawn'
  | 'rejected'
  | 'reversed'
  | 'expired';

export type WithdrawalStatus =
  | 'requested'
  | 'approved'
  | 'processing'
  | 'paid'
  | 'simulated_paid'
  | 'rejected'
  | 'failed';

export type PaymentPurpose =
  | 'subscription'
  | 'token_topup'
  | 'business_wallet_topup'
  | 'campaign_funding';
export type PaymentStatus = 'created' | 'authorized' | 'paid' | 'simulated_paid' | 'failed' | 'refunded';

export interface LocationEntity {
  id: string;
  name: string;
  slug: string;
  level: LocationLevel;
  parentId: string | null;
  countryCode: string;
  stateId: string | null;
  districtId: string | null;
  talukaId?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GeoCoordinates {
  lat: number;
  lng: number;
  accuracyMeters?: number | null;
}

export interface PreferredLocation {
  countryId: string;
  stateId: string | null;
  districtId: string | null;
  talukaId?: string | null;
  cityId: string | null;
  label: string;
}

export interface UserEntity {
  id: string;
  name: string;
  handle: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  phoneVerified: boolean;
  emailVerified: boolean;
  avatarUrl: string | null;
  bio: string;
  referralCode: string;
  tokenBalance: number;
  activeSubscriptionId: string | null;
  preferredLocation: PreferredLocation;
  signupSource?: 'direct' | 'referral' | 'business_upgrade';
  consentMarketing: boolean;
  consentTermsAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface RefreshTokenRecord {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface OtpChallengeEntity {
  id: string;
  userId: string;
  phone: string;
  codeHash: string;
  expiresAt: string;
  verifiedAt: string | null;
  attempts: number;
  createdAt: string;
}

export interface BusinessBrandAsset {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'logo' | 'product' | 'banner';
  createdAt: string;
}

export interface BusinessEntity {
  id: string;
  ownerUserId: string;
  name: string;
  categoryId: string;
  categoryName: string;
  description: string;
  logoUrl: string | null;
  contactEmail: string;
  contactPhone: string;
  websiteUrl: string;
  addressLine: string;
  location: PreferredLocation;
  geoCoordinates?: GeoCoordinates | null;
  serviceLocationIds: string[];
  brandAssets: BusinessBrandAsset[];
  verificationStatus: BusinessVerificationStatus;
  tokenBalance: number;
  walletBalancePaise: number;
  activeSubscriptionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessWalletTransactionEntity {
  id: string;
  businessId: string;
  ownerUserId: string;
  actorUserId: string;
  type:
    | 'credit_upi_topup'
    | 'debit_campaign_fund'
    | 'credit_campaign_refund'
    | 'admin_adjustment';
  amountPaise: number;
  balanceAfterPaise: number;
  referenceType: 'payment' | 'campaign' | 'admin';
  referenceId: string;
  upiUtrReference: string | null;
  reason: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface BusinessCategoryEntity {
  id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  createdAt: string;
}

export interface OccasionEntity {
  id: string;
  name: string;
  slug: string;
  category: 'festival' | 'national' | 'seasonal' | 'business_milestone' | 'custom';
  description: string;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateEntity {
  id: string;
  title: string;
  occasionId: string | null;
  category: string;
  outputTypes: CreativeOutputType[];
  dimensions: CreativeDimension[];
  themeColors: {
    primary: string;
    secondary: string;
    accent: string;
    text: string;
  };
  defaultHeadline: string;
  defaultOfferText: string;
  defaultCta: string;
  promptTemplate: string;
  isPremium: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedCreativeEntity {
  id: string;
  businessId: string | null;
  ownerUserId: string;
  templateId: string | null;
  occasionId: string | null;
  occasionName: string;
  intent: PosterIntent;
  category: string;
  outputType: CreativeOutputType;
  dimensions: CreativeDimension;
  inputFields: {
    senderName: string;
    recipientName?: string;
    businessName?: string;
    headline?: string;
    offerText?: string;
    description?: string;
    contactInfo?: string;
    ctaText?: string;
    logoUrl?: string | null;
    productImageUrl?: string | null;
    primaryColor?: string;
    locationText?: string;
    eyebrowText?: string;
    taglineText?: string;
    badgeText?: string;
  };
  generatedImageUrl: string | null;
  generatedVideoUrl: string | null;
  mediaType: 'image' | 'video' | 'caption';
  generatedCaption: string;
  generatedHashtags: string[];
  providerUsed: string;
  providerMode: 'live' | 'mock';
  tokenCost: number;
  status: 'draft' | 'generating' | 'ready' | 'failed' | 'attached' | 'published';
  errorMessage: string | null;
  attachedCampaignId: string | null;
  publishedPostId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlanEntity {
  id: string;
  code: string;
  name: string;
  description: string;
  pricePaise: number;
  billingCycleDays: number;
  monthlyTokens: number;
  rolloverPolicy: TokenRolloverPolicy;
  features: string[];
  isEnterpriseCustom: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessSubscriptionEntity {
  id: string;
  accountType: 'individual' | 'business';
  userId: string;
  businessId: string | null;
  planId: string;
  planName: string;
  status: SubscriptionStatus;
  pricePaise: number;
  tokensAllocated: number;
  rolloverPolicy: TokenRolloverPolicy;
  paymentValidationStatus: 'awaiting_payment' | 'validated' | 'pending_admin_review' | 'rejected';
  paymentMethod: 'yogi_upi' | 'upi_utr' | 'razorpay' | 'sandbox';
  paymentReference: string | null;
  validatedAt: string | null;
  approvedByAdminId: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  startsAt: string;
  expiresAt: string;
  cancelledAt: string | null;
  paymentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TokenTransactionEntity {
  id: string;
  businessId: string | null;
  userId: string;
  type: 'credit_subscription' | 'credit_topup' | 'reserve' | 'debit_confirm' | 'release_refund' | 'admin_adjustment' | 'expiry';
  amount: number;
  balanceAfter: number;
  referenceType: 'subscription' | 'creative' | 'payment' | 'admin';
  referenceId: string;
  reason: string;
  actorUserId: string;
  createdAt: string;
}

export interface CampaignRewardRates {
  likeRewardPaisePerBlock: number;
  likeMilestoneSize: number;
  viewRewardPaisePerBlock: number;
  viewMilestoneSize: number;
}

export interface CampaignAllocationBreakdown {
  totalFundedPaise: number;
  rewardPoolPaise: number;
  platformFeePaise: number;
  aiOperationsPaise: number;
}

export interface CampaignEntity {
  id: string;
  businessId: string;
  ownerUserId: string;
  title: string;
  description: string;
  category: string;
  occasionId: string | null;
  creativeId: string | null;
  creativeUrl: string;
  creativeCaption: string;
  ctaText: string;
  destinationUrl: string;
  startsAt: string;
  endsAt: string;
  targetScope: TargetScope;
  targetLocationIds: string[];
  targetLocationLabels: string[];
  geoCoordinates?: GeoCoordinates | null;
  targetRadiusKm?: number;
  rewardEnabled: boolean;
  budgetPaise: number;
  maxRewardCapPaise: number;
  allocation: CampaignAllocationBreakdown;
  spentRewardPaise: number;
  reservedRewardPaise: number;
  rewardRates: CampaignRewardRates;
  attributionWindowDays: number;
  termsText: string;
  eligibilityRules: string;
  status: CampaignStatus;
  isSponsored: boolean;
  moderationReason: string | null;
  postId: string | null;
  fundedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignLedgerEntity {
  id: string;
  campaignId: string;
  businessId: string;
  type:
    | 'funding'
    | 'platform_fee'
    | 'ai_operations_allocation'
    | 'reward_reserve'
    | 'reward_release'
    | 'reward_reversal'
    | 'refund'
    | 'admin_adjustment';
  amountPaise: number;
  rewardPoolAvailableAfterPaise: number;
  referenceId: string;
  actorUserId: string;
  reason: string;
  idempotencyKey: string | null;
  createdAt: string;
}

export interface PostEntity {
  id: string;
  slug: string;
  campaignId: string | null;
  businessId: string | null;
  authorUserId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl: string | null;
  authorLocationLabel: string;
  occasionName: string | null;
  title: string;
  caption: string;
  hashtags: string[];
  mediaUrl: string;
  mediaType: 'image' | 'video';
  ctaText: string;
  destinationUrl: string;
  category: string;
  isSponsored: boolean;
  rewardEnabled: boolean;
  targetScope: TargetScope;
  targetLocationIds: string[];
  targetLocationLabels: string[];
  geoCoordinates?: GeoCoordinates | null;
  targetRadiusKm?: number;
  likesCount: number;
  commentsCount: number;
  qualifiedViewsCount: number;
  sharesCount: number;
  bookmarkedByUserIds: string[];
  isPublished: boolean;
  moderationStatus?: 'active' | 'hidden' | 'removed';
  moderationReason?: string | null;
  moderatedByAdminId?: string | null;
  moderatedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommentEntity {
  id: string;
  postId: string;
  campaignId: string | null;
  userId: string;
  userName: string;
  userHandle: string;
  attributedSharerUserId?: string | null;
  shareLinkId?: string | null;
  body: string;
  status: 'active' | 'hidden' | 'removed';
  createdAt: string;
  updatedAt: string;
}

export interface ShareLinkEntity {
  id: string;
  code: string;
  referralCode: string;
  campaignId: string;
  postId: string;
  postSlug: string;
  sharerUserId: string;
  attributionWindowDays: number;
  expiresAt: string;
  status: 'active' | 'expired' | 'revoked';
  clicksCount: number;
  uniqueVisitorsCount: number;
  createdAt: string;
}

export interface ReferralAttributionEntity {
  id: string;
  shareLinkId: string;
  shareCode: string;
  referralCode?: string;
  campaignId: string;
  postId?: string;
  sharerUserId: string;
  visitorSessionId: string;
  attributedUserId: string | null;
  status: 'visit_recorded' | 'attributed' | 'expired' | 'rejected';
  decisionReason: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface EngagementEventEntity {
  id: string;
  campaignId: string | null;
  postId: string;
  userId: string | null;
  visitorSessionId: string;
  eventType: 'like' | 'unlike' | 'comment' | 'qualified_view' | 'impression';
  shareLinkId: string | null;
  attributedSharerUserId: string | null;
  activeDurationMs: number;
  visibilityRatio: number;
  ipHash: string;
  userAgentHash: string;
  validationStatus: 'valid' | 'rejected_duplicate' | 'rejected_invalid' | 'flagged_suspicious';
  validationReason: string;
  dedupeKey: string;
  createdAt: string;
}

export interface CampaignEngagementAggregateEntity {
  id: string;
  campaignId: string;
  sharerUserId: string;
  validAttributedLikes: number;
  validAttributedComments: number;
  validAttributedViews: number;
  likeMilestonesPaid: number;
  viewMilestonesPaid: number;
  likeMilestonesReservedOrPaid: number;
  viewMilestonesReservedOrPaid: number;
  updatedAt: string;
}

export interface RewardTransactionEntity {
  id: string;
  userId: string;
  campaignId: string;
  shareLinkId: string | null;
  metricType: 'like_milestone' | 'view_milestone' | 'admin_adjustment';
  milestoneNumber: number;
  amountPaise: number;
  status: RewardStatus;
  statusReason: string;
  availableAt: string;
  idempotencyKey: string;
  actorUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayoutMethod {
  id: string;
  type: 'upi' | 'bank';
  maskedLabel: string;
  accountHolderName: string;
  upiHandleMasked?: string;
  bankLast4?: string;
  ifscCode?: string;
  isDefault: boolean;
  verified: boolean;
}

export interface UserWalletEntity {
  userId: string;
  estimatedPaise: number;
  pendingReviewPaise: number;
  approvedPaise: number;
  availablePaise: number;
  reservedForWithdrawalPaise: number;
  withdrawnTotalPaise: number;
  rejectedOrReversedPaise: number;
  payoutMethods: PayoutMethod[];
  updatedAt: string;
}

export interface WithdrawalEntity {
  id: string;
  userId: string;
  amountPaise: number;
  payoutMethodId: string;
  payoutMaskedLabel: string;
  status: WithdrawalStatus;
  idempotencyKey: string;
  payoutReference: string | null;
  providerMode: 'sandbox' | 'razorpay';
  failureOrRejectReason: string | null;
  reviewedByAdminId: string | null;
  statusHistory: Array<{
    status: WithdrawalStatus;
    actorUserId: string;
    note: string;
    at: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEntity {
  id: string;
  userId: string;
  businessId: string | null;
  purpose: PaymentPurpose;
  referenceId: string;
  amountPaise: number;
  currency: 'INR';
  provider: 'youpi_pg' | 'sandbox' | 'razorpay';
  providerOrderId: string;
  providerPaymentId: string | null;
  status: PaymentStatus;
  invoiceNumber: string;
  gstIncludedPaise: number;
  idempotencyKey: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationEntity {
  id: string;
  userId: string;
  type:
    | 'ai_generation'
    | 'low_tokens'
    | 'subscription'
    | 'campaign_status'
    | 'campaign_budget'
    | 'referral_activity'
    | 'reward_status'
    | 'withdrawal_status'
    | 'announcement';
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ReportEntity {
  id: string;
  reporterUserId: string;
  targetType: 'campaign' | 'post' | 'comment' | 'user';
  targetId: string;
  reason: 'misleading' | 'abusive' | 'spam' | 'inappropriate' | 'fraud';
  details: string;
  status: 'open' | 'under_review' | 'resolved_action_taken' | 'dismissed';
  resolutionNote: string | null;
  reviewedByAdminId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditLogEntity {
  id: string;
  actorUserId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  createdAt: string;
}

export interface PlatformSettingsEntity {
  id: 'global';
  defaultLikeRewardPaisePerBlock: number;
  defaultLikeMilestoneSize: number;
  defaultViewRewardPaisePerBlock: number;
  defaultViewMilestoneSize: number;
  defaultAttributionWindowDays: number;
  defaultPendingReviewHours: number;
  minWithdrawalPaise: number;
  maxDailyRewardCapPerUserPaise: number;
  campaignAllocationPercents: {
    rewardPoolPercent: number;
    platformFeePercent: number;
    aiOperationsPercent: number;
  };
  tokenCosts: Record<CreativeOutputType, number>;
  tokensPerRupee: number;
  tokenTopUpEnabled: boolean;
  tokenTopUpPackSize: number;
  tokenTopUpPricePaise: number;
  autoApproveCampaigns: boolean;
  qualifiedViewMinDurationMs: number;
  qualifiedViewMinVisibilityRatio: number;
  gstPercent: number;
  upiGatewayProvider: 'youpi_pg';
  upiMerchantVpa: string;
  upiMerchantName: string;
  announcementBanner: string;
  updatedAt: string;
}
