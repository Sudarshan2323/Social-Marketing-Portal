import crypto from 'node:crypto';
import { env } from '../config/env.js';
import type {
  AdminAuditLogEntity,
  BusinessCategoryEntity,
  BusinessEntity,
  BusinessSubscriptionEntity,
  BusinessWalletTransactionEntity,
  CampaignEngagementAggregateEntity,
  CampaignEntity,
  CampaignLedgerEntity,
  CommentEntity,
  EngagementEventEntity,
  GeneratedCreativeEntity,
  LocationEntity,
  NotificationEntity,
  OccasionEntity,
  OtpChallengeEntity,
  PaymentEntity,
  PlatformSettingsEntity,
  PostEntity,
  ReferralAttributionEntity,
  RefreshTokenRecord,
  ReportEntity,
  RewardTransactionEntity,
  ShareLinkEntity,
  SubscriptionPlanEntity,
  TemplateEntity,
  TokenTransactionEntity,
  UserEntity,
  UserWalletEntity,
  WithdrawalEntity,
} from '../shared/types.js';

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function createTrackingCode(): string {
  return crypto.randomBytes(12).toString('base64url');
}

export function createOpaqueReferralCode(): string {
  return `PS${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

export function buildPostSlug(title: string, postId: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/\(.*?\)/g, '')
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'post';
  const suffix = postId.replace(/^pst_/, '').slice(-6);
  return `${base}-${suffix}`;
}

export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export interface MemoryStoreState {
  users: Map<string, UserEntity>;
  refreshTokens: Map<string, RefreshTokenRecord>;
  otpChallenges: Map<string, OtpChallengeEntity>;
  businesses: Map<string, BusinessEntity>;
  businessCategories: Map<string, BusinessCategoryEntity>;
  locations: Map<string, LocationEntity>;
  occasions: Map<string, OccasionEntity>;
  templates: Map<string, TemplateEntity>;
  generatedCreatives: Map<string, GeneratedCreativeEntity>;
  subscriptionPlans: Map<string, SubscriptionPlanEntity>;
  businessSubscriptions: Map<string, BusinessSubscriptionEntity>;
  tokenTransactions: TokenTransactionEntity[];
  businessWalletTransactions: BusinessWalletTransactionEntity[];
  campaigns: Map<string, CampaignEntity>;
  campaignLedgers: CampaignLedgerEntity[];
  posts: Map<string, PostEntity>;
  comments: Map<string, CommentEntity>;
  shareLinks: Map<string, ShareLinkEntity>;
  referralAttributions: Map<string, ReferralAttributionEntity>;
  engagementEvents: EngagementEventEntity[];
  campaignEngagementAggregates: Map<string, CampaignEngagementAggregateEntity>;
  rewardTransactions: Map<string, RewardTransactionEntity>;
  userWallets: Map<string, UserWalletEntity>;
  withdrawals: Map<string, WithdrawalEntity>;
  payments: Map<string, PaymentEntity>;
  notifications: Map<string, NotificationEntity>;
  reports: Map<string, ReportEntity>;
  adminAuditLogs: AdminAuditLogEntity[];
  webhookIdempotencyKeys: Set<string>;
  usedUpiUtrReferences: Set<string>;
  engagementDedupeKeys: Set<string>;
  rewardIdempotencyKeys: Set<string>;
  withdrawalIdempotencyKeys: Set<string>;
  dailyVisitorKeys: Set<string>;
  dailyVisits: Array<{ dateKey: string; visitorSessionId: string; at: string }>;
  platformSettings: PlatformSettingsEntity;
}

function createDefaultPlatformSettings(): PlatformSettingsEntity {
  return {
    id: 'global',
    defaultLikeRewardPaisePerBlock: 1000, // ₹10 per 100 valid likes
    defaultLikeMilestoneSize: 100,
    defaultViewRewardPaisePerBlock: 1000, // ₹10 per 1,000 qualified views
    defaultViewMilestoneSize: 1000,
    defaultAttributionWindowDays: 7,
    defaultPendingReviewHours: 48,
    minWithdrawalPaise: 10000, // ₹100 minimum withdrawal
    maxDailyRewardCapPerUserPaise: 500000, // ₹5,000/day safety cap
    campaignAllocationPercents: {
      rewardPoolPercent: 50,
      platformFeePercent: 30,
      aiOperationsPercent: 20,
    },
    tokenCosts: {
      image_standard: 25,
      image_premium: 50,
      video_short: 100,
      caption: 1,
    },
    tokensPerRupee: 1,
    tokenTopUpEnabled: true,
    tokenTopUpPackSize: 100,
    tokenTopUpPricePaise: 10000,
    autoApproveCampaigns: true,
    qualifiedViewMinDurationMs: 4000,
    qualifiedViewMinVisibilityRatio: 0.5,
    gstPercent: 18,
    upiGatewayProvider: 'youpi_pg',
    upiMerchantVpa: env.UPI_MERCHANT_VPA || 'sid08022022@okaxis',
    upiMerchantName: env.UPI_MERCHANT_NAME || 'PracharSetu',
    announcementBanner:
      'Welcome to PracharSetu — Yogi UPI (YouPI-PG) Scan & Pay active for subscriptions & AI tokens.',
    updatedAt: new Date().toISOString(),
  };
}

function createEmptyStoreState(): MemoryStoreState {
  return {
    users: new Map(),
    refreshTokens: new Map(),
    otpChallenges: new Map(),
    businesses: new Map(),
    businessCategories: new Map(),
    locations: new Map(),
    occasions: new Map(),
    templates: new Map(),
    generatedCreatives: new Map(),
    subscriptionPlans: new Map(),
    businessSubscriptions: new Map(),
    tokenTransactions: [],
    businessWalletTransactions: [],
    campaigns: new Map(),
    campaignLedgers: [],
    posts: new Map(),
    comments: new Map(),
    shareLinks: new Map(),
    referralAttributions: new Map(),
    engagementEvents: [],
    campaignEngagementAggregates: new Map(),
    rewardTransactions: new Map(),
    userWallets: new Map(),
    withdrawals: new Map(),
    payments: new Map(),
    notifications: new Map(),
    reports: new Map(),
    adminAuditLogs: [],
    webhookIdempotencyKeys: new Set(),
    usedUpiUtrReferences: new Set(),
    engagementDedupeKeys: new Set(),
    rewardIdempotencyKeys: new Set(),
    withdrawalIdempotencyKeys: new Set(),
    dailyVisitorKeys: new Set(),
    dailyVisits: [],
    platformSettings: createDefaultPlatformSettings(),
  };
}

class TransactionalMemoryStore {
  public state: MemoryStoreState = createEmptyStoreState();
  private readonly locks = new Map<string, Promise<void>>();

  public reset(): void {
    this.state = createEmptyStoreState();
    this.locks.clear();
  }

  /**
   * Acquires deterministic key-ordered mutexes and rolls back state on exception.
   * This prevents race conditions on concurrent token debits, reward caps, and withdrawals.
   */
  public async runInTransaction<T>(lockKeys: string[], fn: (state: MemoryStoreState) => Promise<T> | T): Promise<T> {
    const sortedKeys = [...new Set(lockKeys)].sort();
    const releaseFns: Array<() => void> = [];

    for (const key of sortedKeys) {
      const prev = this.locks.get(key) ?? Promise.resolve();
      let releaseCurrent!: () => void;
      const next = new Promise<void>((resolve) => {
        releaseCurrent = resolve;
      });
      this.locks.set(key, prev.then(() => next));
      await prev;
      releaseFns.push(() => {
        releaseCurrent();
        if (this.locks.get(key) === next) {
          this.locks.delete(key);
        }
      });
    }

    const snapshot = structuredClone(this.state);
    try {
      const result = await fn(this.state);
      return result;
    } catch (error) {
      this.state = snapshot;
      throw error;
    } finally {
      for (const release of releaseFns.reverse()) {
        release();
      }
    }
  }
}

export const db = new TransactionalMemoryStore();
