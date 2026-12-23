import { db } from '../../store/memoryStore.js';
import { assertBusinessOwnership, getBusinessByOwnerId } from '../businesses/businesses.service.js';
import { recomputeWalletFromRewards } from '../rewards/rewards.service.js';

export function getPublicUserAnalytics(userId: string) {
  const wallet = recomputeWalletFromRewards(db.state, userId);
  const shareLinks = [...db.state.shareLinks.values()].filter((s) => s.sharerUserId === userId);
  const attributions = [...db.state.referralAttributions.values()].filter(
    (a) => a.sharerUserId === userId,
  );
  const aggregates = [...db.state.campaignEngagementAggregates.values()].filter(
    (a) => a.sharerUserId === userId,
  );
  const rewards = [...db.state.rewardTransactions.values()].filter((r) => r.userId === userId);
  const withdrawals = [...db.state.withdrawals.values()].filter((w) => w.userId === userId);

  const byCampaign = shareLinks.map((link) => {
    const campaign = db.state.campaigns.get(link.campaignId);
    const post = link.postId ? db.state.posts.get(link.postId) : null;
    const agg = aggregates.find((a) => a.campaignId === link.campaignId);
    return {
      campaignId: link.campaignId,
      campaignTitle: campaign?.title ?? post?.title ?? 'Shared Post',
      clicks: link.clicksCount,
      uniqueVisitors: link.uniqueVisitorsCount,
      attributedLikes: agg?.validAttributedLikes ?? 0,
      attributedComments: agg?.validAttributedComments ?? 0,
      attributedViews: agg?.validAttributedViews ?? 0,
    };
  });

  return {
    rangeLabel: 'All recorded activity (server-derived)',
    summary: {
      shareLinksCreated: shareLinks.length,
      referralClicks: shareLinks.reduce((acc, l) => acc + l.clicksCount, 0),
      attributedRegistrations: attributions.filter((a) => a.status === 'attributed').length,
      validAttributedLikes: aggregates.reduce((acc, a) => acc + a.validAttributedLikes, 0),
      validAttributedComments: aggregates.reduce((acc, a) => acc + (a.validAttributedComments ?? 0), 0),
      validAttributedViews: aggregates.reduce((acc, a) => acc + a.validAttributedViews, 0),
      pendingRewardsPaise: wallet.pendingReviewPaise,
      approvedRewardsPaise: wallet.approvedPaise,
      availableRewardsPaise: wallet.availablePaise,
      withdrawnTotalPaise: wallet.withdrawnTotalPaise,
    },
    byCampaign,
    recentRewardsCount: rewards.length,
    withdrawalsCount: withdrawals.length,
  };
}

export function getBusinessAnalytics(actorUserId: string, actorRole: string, businessId?: string) {
  const business = businessId
    ? assertBusinessOwnership(businessId, actorUserId, actorRole)
    : getBusinessByOwnerId(actorUserId);

  if (!business) {
    return null;
  }

  const campaigns = [...db.state.campaigns.values()].filter((c) => c.businessId === business.id);
  const campaignIds = new Set(campaigns.map((c) => c.id));
  const posts = [...db.state.posts.values()].filter(
    (p) => Boolean(p.campaignId && campaignIds.has(p.campaignId)),
  );
  const attributions = [...db.state.referralAttributions.values()].filter(
    (a) => campaignIds.has(a.campaignId) && a.status === 'attributed',
  );
  const uniqueAttributedUsers = new Set(
    attributions.map((a) => a.attributedUserId).filter((v): v is string => Boolean(v)),
  );
  const creatives = [...db.state.generatedCreatives.values()].filter(
    (c) => c.businessId === business.id,
  );
  const tokenTx = db.state.tokenTransactions.filter((t) => t.businessId === business.id);

  const locationPerformanceMap = new Map<string, { label: string; campaigns: number; views: number; likes: number }>();
  for (const c of campaigns) {
    const post = c.postId ? db.state.posts.get(c.postId) : null;
    for (const label of c.targetLocationLabels.length > 0 ? c.targetLocationLabels : ['All India']) {
      const entry = locationPerformanceMap.get(label) ?? { label, campaigns: 0, views: 0, likes: 0 };
      entry.campaigns += 1;
      entry.views += post?.qualifiedViewsCount ?? 0;
      entry.likes += post?.likesCount ?? 0;
      locationPerformanceMap.set(label, entry);
    }
  }

  const totalFundedRewardPoolPaise = campaigns
    .filter((c) => Boolean(c.fundedAt))
    .reduce((acc, c) => acc + c.allocation.rewardPoolPaise, 0);
  const totalRewardSpentPaise = campaigns.reduce((acc, c) => acc + c.spentRewardPaise, 0);
  const totalRewardReservedPaise = campaigns.reduce((acc, c) => acc + c.reservedRewardPaise, 0);

  return {
    rangeLabel: 'All recorded campaign activity (server-derived)',
    businessId: business.id,
    summary: {
      totalCampaigns: campaigns.length,
      activeCampaigns: campaigns.filter((c) => c.status === 'active').length,
      qualifiedViews: posts.reduce((acc, p) => acc + p.qualifiedViewsCount, 0),
      likes: posts.reduce((acc, p) => acc + p.likesCount, 0),
      comments: posts.reduce((acc, p) => acc + p.commentsCount, 0),
      shares: posts.reduce((acc, p) => acc + p.sharesCount, 0),
      uniqueAttributedUsers: uniqueAttributedUsers.size,
      totalFundedRewardPoolPaise,
      totalRewardSpentPaise,
      totalRewardReservedPaise,
      remainingRewardBalancePaise: Math.max(
        0,
        totalFundedRewardPoolPaise - totalRewardSpentPaise - totalRewardReservedPaise,
      ),
      creativesGenerated: creatives.filter((c) => c.status === 'ready' || c.status === 'attached').length,
      tokensUsed: tokenTx.filter((t) => t.type === 'reserve').reduce((acc, t) => acc + Math.abs(t.amount), 0),
      tokenBalance: business.tokenBalance,
    },
    campaignBreakdown: campaigns.map((c) => {
      const post = c.postId ? db.state.posts.get(c.postId) : null;
      return {
        id: c.id,
        title: c.title,
        status: c.status,
        likes: post?.likesCount ?? 0,
        qualifiedViews: post?.qualifiedViewsCount ?? 0,
        shares: post?.sharesCount ?? 0,
        spentRewardPaise: c.spentRewardPaise,
        reservedRewardPaise: c.reservedRewardPaise,
        rewardPoolPaise: c.allocation.rewardPoolPaise,
      };
    }),
    locationPerformance: [...locationPerformanceMap.values()],
  };
}

export type AdminAnalyticsRange = 'day' | 'week' | 'month' | 'year' | 'custom';

function resolveRangeBounds(input?: {
  range?: AdminAnalyticsRange;
  from?: string;
  to?: string;
}): { range: AdminAnalyticsRange; startMs: number; endMs: number; label: string } {
  const range: AdminAnalyticsRange = input?.range ?? 'month';
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (range === 'day') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    return { range, startMs: start.getTime(), endMs: endOfToday.getTime(), label: 'Today' };
  }
  if (range === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    return { range, startMs: start.getTime(), endMs: endOfToday.getTime(), label: 'Last 7 Days' };
  }
  if (range === 'year') {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    return { range, startMs: start.getTime(), endMs: endOfToday.getTime(), label: `Year ${now.getFullYear()}` };
  }
  if (range === 'custom' && (input?.from || input?.to)) {
    const parsedFrom = input.from ? new Date(`${input.from}T00:00:00.000Z`).getTime() : 0;
    const parsedTo = input.to
      ? new Date(`${input.to}T23:59:59.999Z`).getTime()
      : endOfToday.getTime();
    const startMs = Number.isFinite(parsedFrom) ? parsedFrom : 0;
    const endMs = Number.isFinite(parsedTo) ? parsedTo : endOfToday.getTime();
    return {
      range,
      startMs,
      endMs: Math.max(startMs, endMs),
      label: `${input.from ?? 'Start'} to ${input.to ?? 'Today'}`,
    };
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  return { range: 'month', startMs: monthStart.getTime(), endMs: endOfToday.getTime(), label: 'This Month' };
}

export function getAdminAnalytics(rangeInput?: {
  range?: AdminAnalyticsRange;
  from?: string;
  to?: string;
}) {
  const bounds = resolveRangeBounds(rangeInput);
  const inRange = (iso: string) => {
    const ms = new Date(iso).getTime();
    return Number.isFinite(ms) && ms >= bounds.startMs && ms <= bounds.endMs;
  };
  const todayKey = new Date().toISOString().slice(0, 10);

  const users = [...db.state.users.values()];
  const businesses = [...db.state.businesses.values()];
  const campaigns = [...db.state.campaigns.values()];
  const allPayments = [...db.state.payments.values()];
  const payments = allPayments.filter(
    (p) => p.status === 'paid' || p.status === 'simulated_paid',
  );
  const realPaidPayments = allPayments.filter((p) => p.status === 'paid');
  const pendingUpiPayments = allPayments.filter((p) => p.status === 'authorized');

  // Range-filtered real verified revenue (status === 'paid' ONLY)
  const rangePaidPayments = realPaidPayments.filter((p) => inRange(p.updatedAt || p.createdAt));
  const rangeSubTokenRevenuePaise = rangePaidPayments
    .filter((p) => p.purpose === 'subscription' || p.purpose === 'token_topup')
    .reduce((acc, p) => acc + p.amountPaise, 0);
  const rangeCampaignFundingPaise = rangePaidPayments
    .filter((p) => p.purpose === 'campaign_funding' || p.purpose === 'business_wallet_topup')
    .reduce((acc, p) => acc + p.amountPaise, 0);
  const rangeRevenuePaise = rangePaidPayments.reduce((acc, p) => acc + p.amountPaise, 0);
  const rangePendingPaymentsPaise = pendingUpiPayments
    .filter((p) => inRange(p.createdAt))
    .reduce((acc, p) => acc + p.amountPaise, 0);

  // Range-filtered new users & signup source pie breakdown
  const rangeUsers = users.filter((u) => inRange(u.createdAt));
  const directCount = rangeUsers.filter((u) => !u.signupSource || u.signupSource === 'direct').length;
  const referralCount = rangeUsers.filter((u) => u.signupSource === 'referral').length;
  const upgradeCount = rangeUsers.filter((u) => u.signupSource === 'business_upgrade').length;
  const userSourceBreakdown = [
    { key: 'direct' as const, name: 'Direct Sign-up', value: directCount },
    { key: 'referral' as const, name: 'Referral Link', value: referralCount },
    { key: 'business_upgrade' as const, name: 'Business Upgrade', value: upgradeCount },
  ];

  // Daily unique visitors (real tracked visits, zero fake numbers)
  const todayVisitors = new Set(
    db.state.dailyVisits.filter((v) => v.dateKey === todayKey).map((v) => v.visitorSessionId),
  ).size;
  const rangeDailyVisitors = new Set(
    db.state.dailyVisits.filter((v) => inRange(v.at)).map((v) => `${v.dateKey}:${v.visitorSessionId}`),
  ).size;

  const adminUpiCollectedPaise = realPaidPayments.reduce((acc, p) => acc + p.amountPaise, 0);
  const adminUpiPendingPaise = pendingUpiPayments.reduce((acc, p) => acc + p.amountPaise, 0);
  const rewards = [...db.state.rewardTransactions.values()];
  const withdrawals = [...db.state.withdrawals.values()];
  const suspiciousEvents = db.state.engagementEvents.filter(
    (e) => e.validationStatus === 'flagged_suspicious',
  );
  const openReports = [...db.state.reports.values()].filter((r) => r.status === 'open');
  const creatives = [...db.state.generatedCreatives.values()];

  const subscriptionRevenuePaise = payments
    .filter((p) => p.purpose === 'subscription' || p.purpose === 'token_topup')
    .reduce((acc, p) => acc + p.amountPaise, 0);
  const campaignFundingPaise = payments
    .filter((p) => p.purpose === 'campaign_funding')
    .reduce((acc, p) => acc + p.amountPaise, 0);
  const platformFeesPaise = campaigns
    .filter((c) => Boolean(c.fundedAt))
    .reduce((acc, c) => acc + c.allocation.platformFeePaise, 0);
  const aiOperationsAllocationPaise = campaigns
    .filter((c) => Boolean(c.fundedAt))
    .reduce((acc, c) => acc + c.allocation.aiOperationsPaise, 0);

  const rewardsPendingPaise = rewards
    .filter((r) => r.status === 'pending_review' || r.status === 'estimated')
    .reduce((acc, r) => acc + r.amountPaise, 0);
  const rewardsApprovedAvailablePaise = rewards
    .filter((r) => r.status === 'approved' || r.status === 'available' || r.status === 'withdrawn')
    .reduce((acc, r) => acc + r.amountPaise, 0);
  const payoutsCompletedPaise = withdrawals
    .filter((w) => w.status === 'paid' || w.status === 'simulated_paid')
    .reduce((acc, w) => acc + w.amountPaise, 0);
  const adminTreasuryVerifiedInflowPaise = adminUpiCollectedPaise;
  const adminTreasuryPaidOutPaise = withdrawals
    .filter((w) => w.status === 'paid')
    .reduce((acc, w) => acc + w.amountPaise, 0);
  const adminTreasurySimulatedPaidOutPaise = withdrawals
    .filter((w) => w.status === 'simulated_paid')
    .reduce((acc, w) => acc + w.amountPaise, 0);
  const adminTreasuryReservedPaise = withdrawals
    .filter((w) => w.status === 'requested' || w.status === 'approved' || w.status === 'processing')
    .reduce((acc, w) => acc + w.amountPaise, 0);
  const adminTreasuryAvailablePaise = Math.max(
    0,
    adminTreasuryVerifiedInflowPaise - adminTreasuryPaidOutPaise - adminTreasuryReservedPaise,
  );

  const tokensConsumed = db.state.tokenTransactions
    .filter((t) => t.type === 'reserve')
    .reduce((acc, t) => acc + Math.abs(t.amount), 0);

  return {
    range: bounds.range,
    rangeLabel: bounds.label,
    summary: {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.status === 'active').length,
      registeredBusinesses: businesses.length,
      activeCampaigns: campaigns.filter((c) => c.status === 'active').length,
      pendingCampaignApprovals: campaigns.filter((c) => c.status === 'pending_approval').length,
      subscriptionRevenuePaise,
      rangeRevenuePaise,
      rangeSubTokenRevenuePaise,
      rangeCampaignFundingPaise,
      rangePendingPaymentsPaise,
      rangeNewUsers: rangeUsers.length,
      rangeDailyVisitors,
      todayVisitors,
      adminUpiCollectedPaise,
      adminUpiPendingPaise,
      adminUpiPaidCount: realPaidPayments.length,
      adminUpiPendingCount: pendingUpiPayments.length,
      adminTreasuryVerifiedInflowPaise,
      adminTreasuryPaidOutPaise,
      adminTreasurySimulatedPaidOutPaise,
      adminTreasuryReservedPaise,
      adminTreasuryAvailablePaise,
      campaignFundingPaise,
      platformFeesPaise,
      aiOperationsAllocationPaise,
      rewardsPendingPaise,
      rewardsApprovedAvailablePaise,
      payoutsCompletedPaise,
      tokensConsumed,
      creativesGenerated: creatives.filter((c) => c.status === 'ready' || c.status === 'attached').length,
      estimatedAiProviderCostPaise: tokensConsumed * 150, // Estimated ₹1.50/token reference cost
      fraudFlagsCount: suspiciousEvents.length,
      openReportsCount: openReports.length,
    },
    userSourceBreakdown,
    campaignsByStatus: [
      { status: 'active', count: campaigns.filter((c) => c.status === 'active').length },
      { status: 'pending_approval', count: campaigns.filter((c) => c.status === 'pending_approval').length },
      { status: 'paused', count: campaigns.filter((c) => c.status === 'paused').length },
      { status: 'budget_exhausted', count: campaigns.filter((c) => c.status === 'budget_exhausted').length },
      { status: 'completed', count: campaigns.filter((c) => c.status === 'completed').length },
      { status: 'rejected', count: campaigns.filter((c) => c.status === 'rejected').length },
    ],
  };
}
