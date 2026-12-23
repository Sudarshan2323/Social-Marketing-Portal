export type UserRole = 'public' | 'business' | 'admin';
export type AccountStatus = 'active' | 'pending_verification' | 'suspended';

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

export interface User {
  id: string;
  name: string;
  handle: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  phoneVerified: boolean;
  emailVerified: boolean;
  avatarUrl: string | null;
  bio: string;
  referralCode?: string;
  tokenBalance: number;
  activeSubscriptionId: string | null;
  preferredLocation: PreferredLocation;
  consentMarketing: boolean;
  createdAt: string;
}

export interface LocationItem {
  id: string;
  name: string;
  slug: string;
  level: 'country' | 'state' | 'district' | 'taluka' | 'city';
  parentId: string | null;
  stateId: string | null;
  districtId: string | null;
  talukaId?: string | null;
  isActive: boolean;
}

export interface LocationTree {
  country: LocationItem | null;
  states: LocationItem[];
  districts: LocationItem[];
  talukas?: LocationItem[];
  cities: LocationItem[];
}

export interface BusinessCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
}

export interface BrandAsset {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'logo' | 'product' | 'banner';
  createdAt: string;
}

export interface Business {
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
  brandAssets: BrandAsset[];
  verificationStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  tokenBalance: number;
  walletBalancePaise?: number;
  activeSubscriptionId: string | null;
  createdAt: string;
}

export interface BusinessWalletTransaction {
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
  createdAt: string;
}

export interface Occasion {
  id: string;
  name: string;
  slug: string;
  category: 'festival' | 'national' | 'seasonal' | 'business_milestone' | 'custom';
  description: string;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface Template {
  id: string;
  title: string;
  occasionId: string | null;
  category: string;
  outputTypes: Array<'image_standard' | 'image_premium' | 'caption' | 'video_short'>;
  dimensions: Array<'1:1' | '4:5' | '16:9' | '9:16'>;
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
}

export type PosterIntent = 'wishing' | 'thank_you' | 'celebration' | 'promotion';

export interface GeneratedCreative {
  id: string;
  businessId: string | null;
  ownerUserId: string;
  templateId: string | null;
  occasionId: string | null;
  occasionName: string;
  intent: PosterIntent;
  category: string;
  outputType: 'image_standard' | 'image_premium' | 'caption' | 'video_short';
  dimensions: '1:1' | '4:5' | '16:9' | '9:16';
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
}

export interface AiCapabilities {
  imageProvider: string;
  imageMode: 'live' | 'mock';
  textProvider: string;
  textMode: 'live' | 'mock';
  videoProvider: string;
  videoAvailable: boolean;
  tokensPerRupee: number;
  tokenCosts: Record<'image_standard' | 'image_premium' | 'caption' | 'video_short', number>;
  notice: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  pricePaise: number;
  billingCycleDays: number;
  monthlyTokens: number;
  rolloverPolicy: 'expire' | 'rollover';
  features: string[];
  isEnterpriseCustom: boolean;
  isActive: boolean;
}

export interface BusinessSubscription {
  id: string;
  accountType: 'individual' | 'business';
  userId: string;
  userName?: string;
  userEmail?: string;
  businessId: string | null;
  businessName?: string | null;
  planId: string;
  planName: string;
  status: 'pending_validation' | 'pending_approval' | 'active' | 'expired' | 'cancelled' | 'rejected';
  pricePaise: number;
  tokensAllocated: number;
  rolloverPolicy: 'expire' | 'rollover';
  paymentValidationStatus: 'awaiting_payment' | 'validated' | 'pending_admin_review' | 'rejected';
  paymentMethod: 'yogi_upi' | 'razorpay' | 'upi_utr' | 'sandbox';
  paymentId?: string | null;
  paymentReference: string | null;
  validatedAt: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  startsAt: string;
  expiresAt: string;
  cancelledAt: string | null;
}

export interface TokenTransaction {
  id: string;
  businessId: string | null;
  businessName?: string;
  type: string;
  amount: number;
  balanceAfter: number;
  referenceType: string;
  referenceId: string;
  reason: string;
  createdAt: string;
}

export interface YoupiQrSession {
  provider: 'youpi_pg';
  mode: 'live' | 'qr_scan_review';
  merchantVpa: string;
  merchantName: string;
  orderRef: string;
  amountPaise: number;
  amountRupees: string;
  upiUri: string;
  qrDataUrl: string;
  expiresAt: string;
  gatewayReference: string | null;
}

export interface PaymentRecord {
  id: string;
  purpose: 'subscription' | 'token_topup' | 'business_wallet_topup' | 'campaign_funding';
  referenceId: string;
  amountPaise: number;
  provider: 'youpi_pg' | 'sandbox' | 'razorpay';
  providerOrderId: string;
  providerPaymentId: string | null;
  status: 'created' | 'authorized' | 'paid' | 'simulated_paid' | 'failed' | 'refunded';
  invoiceNumber: string;
  gstIncludedPaise: number;
  businessName?: string;
  metadata?: {
    youpiSession?: YoupiQrSession;
    [key: string]: unknown;
  };
  createdAt: string;
}

export interface CampaignRewardRates {
  likeRewardPaisePerBlock: number;
  likeMilestoneSize: number;
  viewRewardPaisePerBlock: number;
  viewMilestoneSize: number;
}

export interface CampaignAllocation {
  totalFundedPaise: number;
  rewardPoolPaise: number;
  platformFeePaise: number;
  aiOperationsPaise: number;
}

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

export interface Campaign {
  id: string;
  businessId: string;
  businessName?: string;
  title: string;
  description: string;
  category: string;
  occasionId: string | null;
  creativeUrl: string;
  creativeCaption: string;
  ctaText: string;
  destinationUrl: string;
  startsAt: string;
  endsAt: string;
  targetScope: 'all_india' | 'states' | 'districts' | 'cities';
  targetLocationIds: string[];
  targetLocationLabels: string[];
  geoCoordinates?: GeoCoordinates | null;
  targetRadiusKm?: number;
  rewardEnabled: boolean;
  budgetPaise: number;
  maxRewardCapPaise: number;
  allocation: CampaignAllocation;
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
}

export interface FeedPost {
  id: string;
  slug?: string;
  campaignId: string | null;
  title: string;
  caption: string;
  hashtags: string[];
  mediaUrl: string;
  mediaType: 'image' | 'video';
  ctaText: string;
  destinationUrl: string;
  category: string;
  occasionName: string | null;
  isSponsored: boolean;
  rewardEnabled: boolean;
  rewardRates: CampaignRewardRates;
  remainingRewardPoolPaise: number;
  targetScope: string;
  targetLocationLabels: string[];
  targetRadiusKm?: number;
  distanceKm?: number | null;
  inBusinessPriorityZone?: boolean;
  inViewerRadius?: boolean;
  likesCount: number;
  commentsCount: number;
  qualifiedViewsCount: number;
  sharesCount: number;
  hasLiked: boolean;
  isBookmarked: boolean;
  createdAt: string;
  endsAt: string;
  author: {
    id: string;
    name: string;
    handle: string;
    avatarUrl: string | null;
    locationLabel: string;
  };
}

export interface CommentItem {
  id: string;
  postId: string;
  campaignId: string | null;
  userId: string;
  userName: string;
  userHandle?: string;
  body: string;
  createdAt: string;
}

export interface ShareLinkSummary {
  id: string;
  code: string;
  referralCode?: string;
  postId?: string;
  postSlug?: string;
  sharePath?: string;
  campaignId: string;
  campaignTitle: string;
  campaignStatus: string;
  rewardEnabled: boolean;
  rewardRates: CampaignRewardRates | null;
  attributionWindowDays: number;
  expiresAt: string;
  status: 'active' | 'expired' | 'revoked';
  clicksCount: number;
  uniqueVisitorsCount: number;
  attributedRegistrations: number;
  validAttributedLikes: number;
  validAttributedComments?: number;
  validAttributedViews: number;
  totalRewardsPaise: number;
  createdAt: string;
}

export interface PayoutMethod {
  id: string;
  type: 'upi' | 'bank';
  maskedLabel: string;
  accountHolderName: string;
  isDefault: boolean;
  verified: boolean;
}

export interface UserWallet {
  userId: string;
  estimatedPaise: number;
  pendingReviewPaise: number;
  approvedPaise?: number;
  availablePaise: number;
  reservedForWithdrawalPaise: number;
  withdrawnTotalPaise: number;
  rejectedOrReversedPaise: number;
  payoutMethods: PayoutMethod[];
  updatedAt: string;
}

export interface RewardTransaction {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  campaignId: string;
  campaignTitle?: string;
  metricType: 'like_milestone' | 'view_milestone' | 'admin_adjustment';
  milestoneNumber: number;
  amountPaise: number;
  status:
    | 'estimated'
    | 'pending_review'
    | 'approved'
    | 'available'
    | 'withdrawn'
    | 'rejected'
    | 'reversed'
    | 'expired';
  statusReason: string;
  availableAt: string;
  createdAt: string;
}

export interface WithdrawalRecord {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  amountPaise: number;
  payoutMaskedLabel: string;
  status:
    | 'requested'
    | 'approved'
    | 'processing'
    | 'paid'
    | 'simulated_paid'
    | 'rejected'
    | 'failed';
  payoutReference: string | null;
  providerMode: 'sandbox' | 'razorpay';
  failureOrRejectReason: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PlatformSettings {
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
  tokenCosts: Record<'image_standard' | 'image_premium' | 'caption' | 'video_short', number>;
  tokensPerRupee: number;
  tokenTopUpEnabled: boolean;
  tokenTopUpPackSize: number;
  tokenTopUpPricePaise: number;
  autoApproveCampaigns: boolean;
  qualifiedViewMinDurationMs: number;
  qualifiedViewMinVisibilityRatio: number;
  gstPercent: number;
  upiGatewayProvider?: 'youpi_pg';
  upiMerchantVpa?: string;
  upiMerchantName?: string;
  announcementBanner: string;
}

export interface AdminAuditLog {
  id: string;
  actorUserId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  reporterUserId: string;
  targetType: 'campaign' | 'post' | 'comment' | 'user';
  targetId: string;
  reason: string;
  details: string;
  status: 'open' | 'under_review' | 'resolved_action_taken' | 'dismissed';
  resolutionNote: string | null;
  createdAt: string;
}

export interface AdminPostItem {
  id: string;
  slug?: string;
  campaignId: string | null;
  businessId: string | null;
  businessName: string | null;
  authorUserId: string;
  authorName: string;
  authorHandle: string;
  authorEmail: string;
  title: string;
  caption: string;
  mediaUrl: string;
  category: string;
  likesCount: number;
  commentsCount: number;
  qualifiedViewsCount: number;
  sharesCount: number;
  isPublished: boolean;
  moderationStatus?: 'active' | 'hidden' | 'removed';
  moderationReason?: string | null;
  createdAt: string;
}
