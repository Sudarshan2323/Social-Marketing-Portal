import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import type {
  Business,
  BusinessCategory,
  BusinessSubscription,
  BusinessWalletTransaction,
  Campaign,
  PaymentRecord,
  SubscriptionPlan,
  TokenTransaction,
} from '@/types';

interface BusinessState {
  profile: Business | null;
  categories: BusinessCategory[];
  plans: SubscriptionPlan[];
  tokenBalance: number;
  walletBalancePaise: number;
  pendingWalletTopupPaise: number;
  walletTransactions: BusinessWalletTransaction[];
  tokensPerRupee: number;
  activeSubscription: BusinessSubscription | null;
  latestSubscription: BusinessSubscription | null;
  isSubscriptionActive: boolean;
  isExpired: boolean;
  subscriptionHistory: BusinessSubscription[];
  tokenTransactions: TokenTransaction[];
  payments: PaymentRecord[];
  campaigns: Campaign[];
  analytics: {
    summary: {
      totalCampaigns: number;
      activeCampaigns: number;
      qualifiedViews: number;
      likes: number;
      comments: number;
      shares: number;
      uniqueAttributedUsers: number;
      totalFundedRewardPoolPaise: number;
      totalRewardSpentPaise: number;
      totalRewardReservedPaise: number;
      remainingRewardBalancePaise: number;
      creativesGenerated: number;
      tokensUsed: number;
      tokenBalance: number;
    };
    campaignBreakdown: Array<{
      id: string;
      title: string;
      status: string;
      likes: number;
      qualifiedViews: number;
      shares: number;
      spentRewardPaise: number;
      reservedRewardPaise: number;
      rewardPoolPaise: number;
    }>;
    locationPerformance: Array<{
      label: string;
      campaigns: number;
      views: number;
      likes: number;
    }>;
  } | null;
  loading: boolean;
}

const initialState: BusinessState = {
  profile: null,
  categories: [],
  plans: [],
  tokenBalance: 0,
  walletBalancePaise: 0,
  pendingWalletTopupPaise: 0,
  walletTransactions: [],
  tokensPerRupee: 1,
  activeSubscription: null,
  latestSubscription: null,
  isSubscriptionActive: false,
  isExpired: false,
  subscriptionHistory: [],
  tokenTransactions: [],
  payments: [],
  campaigns: [],
  analytics: null,
  loading: false,
};

export const fetchBillingOverview = createAsyncThunk('business/fetchBilling', async () => {
  const [plansRes, subRes, tokenRes, payRes, cfgRes] = await Promise.all([
    apiRequest<SubscriptionPlan[]>('/api/subscriptions/plans'),
    apiRequest<{
      business: Business | null;
      activeSubscription: BusinessSubscription | null;
      latestSubscription: BusinessSubscription | null;
      isSubscriptionActive: boolean;
      isExpired: boolean;
      history: BusinessSubscription[];
    }>('/api/subscriptions/me'),
    apiRequest<{ tokenBalance: number; transactions: TokenTransaction[] }>('/api/tokens/ledger'),
    apiRequest<PaymentRecord[]>('/api/payments/history'),
    apiRequest<{ tokensPerRupee: number }>('/api/tokens/config'),
  ]);

  return {
    plans: plansRes.data,
    profile: subRes.data.business,
    activeSubscription: subRes.data.activeSubscription,
    latestSubscription: subRes.data.latestSubscription,
    isSubscriptionActive: subRes.data.isSubscriptionActive,
    isExpired: subRes.data.isExpired,
    subscriptionHistory: subRes.data.history,
    tokenBalance: tokenRes.data.tokenBalance,
    tokenTransactions: tokenRes.data.transactions,
    payments: payRes.data,
    tokensPerRupee: cfgRes.data.tokensPerRupee,
  };
});

export const fetchBusinessBootstrap = createAsyncThunk(
  'business/bootstrap',
  async (_arg, { getState }) => {
    const role = (getState() as { auth?: { user?: { role?: string } | null } }).auth?.user?.role;
    const isBusiness = role === 'business';

    const [profileRes, catsRes, plansRes, tokenCfgRes, subRes, tokenRes, payRes] = await Promise.all([
      isBusiness
        ? apiRequest<Business | null>('/api/businesses/me')
        : Promise.resolve({ data: null as Business | null }),
      apiRequest<BusinessCategory[]>('/api/businesses/categories'),
      apiRequest<SubscriptionPlan[]>('/api/subscriptions/plans'),
      apiRequest<{ tokensPerRupee: number }>('/api/tokens/config'),
      apiRequest<{
        business: Business | null;
        activeSubscription: BusinessSubscription | null;
        latestSubscription: BusinessSubscription | null;
        isSubscriptionActive: boolean;
        isExpired: boolean;
        history: BusinessSubscription[];
      }>('/api/subscriptions/me'),
      apiRequest<{ tokenBalance: number; transactions: TokenTransaction[] }>('/api/tokens/ledger'),
      apiRequest<PaymentRecord[]>('/api/payments/history'),
    ]);

    const resolvedProfile = profileRes.data ?? subRes.data.business;
    let campaigns: Campaign[] = [];
    let analytics: BusinessState['analytics'] = null;
    let walletBalancePaise = resolvedProfile?.walletBalancePaise ?? 0;
    let pendingWalletTopupPaise = 0;
    let walletTransactions: BusinessWalletTransaction[] = [];

    if (isBusiness && resolvedProfile) {
      const [campRes, analyticsRes, walletRes] = await Promise.all([
        apiRequest<Campaign[]>('/api/campaigns/mine'),
        apiRequest<BusinessState['analytics']>('/api/analytics/business'),
        apiRequest<{
          businessId: string;
          walletBalancePaise: number;
          pendingTopupPaise: number;
          transactions: BusinessWalletTransaction[];
        }>('/api/businesses/me/wallet'),
      ]);
      campaigns = campRes.data;
      analytics = analyticsRes.data;
      walletBalancePaise = walletRes.data.walletBalancePaise;
      pendingWalletTopupPaise = walletRes.data.pendingTopupPaise;
      walletTransactions = walletRes.data.transactions;
    }

    return {
      profile: resolvedProfile,
      categories: catsRes.data,
      plans: plansRes.data,
      tokensPerRupee: tokenCfgRes.data.tokensPerRupee,
      tokenBalance: tokenRes.data.tokenBalance,
      walletBalancePaise,
      pendingWalletTopupPaise,
      walletTransactions,
      campaigns,
      analytics,
      activeSubscription: subRes.data.activeSubscription,
      latestSubscription: subRes.data.latestSubscription,
      isSubscriptionActive: subRes.data.isSubscriptionActive,
      isExpired: subRes.data.isExpired,
      subscriptionHistory: subRes.data.history,
      tokenTransactions: tokenRes.data.transactions,
      payments: payRes.data,
    };
  },
);

export const saveBusinessProfile = createAsyncThunk(
  'business/saveProfile',
  async (payload: {
    name: string;
    categoryId: string;
    description?: string;
    contactEmail: string;
    contactPhone: string;
    websiteUrl?: string;
    addressLine: string;
    location?: { stateId?: string | null; districtId?: string | null; cityId?: string | null };
    geoCoordinates?: { lat: number; lng: number; accuracyMeters?: number | null } | null;
  }) => {
    const res = await apiRequest<Business>('/api/businesses/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
);

export const uploadBrandAsset = createAsyncThunk(
  'business/uploadBrandAsset',
  async (payload: { businessId: string; file: File; kind: 'logo' | 'product' | 'banner'; name?: string }) => {
    const form = new FormData();
    form.append('file', payload.file);
    form.append('kind', payload.kind);
    if (payload.name) form.append('name', payload.name);
    const res = await apiRequest<{ business: Business }>(`/api/businesses/${payload.businessId}/assets`, {
      method: 'POST',
      body: form,
    });
    return res.data.business;
  },
);

export const createPaymentOrderThunk = createAsyncThunk(
  'business/createOrder',
  async (payload: {
    businessId?: string | null;
    purpose: 'subscription' | 'token_topup' | 'business_wallet_topup' | 'campaign_funding';
    referenceId: string;
    customAmountPaise?: number;
  }) => {
    const res = await apiRequest<PaymentRecord>('/api/payments/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
);

export const fundCampaignFromWalletThunk = createAsyncThunk(
  'business/fundCampaignFromWallet',
  async (campaignId: string) => {
    const res = await apiRequest<{
      campaign: Campaign;
      walletBalancePaise: number;
      walletTransaction: BusinessWalletTransaction;
    }>(`/api/campaigns/${campaignId}/fund-from-wallet`, {
      method: 'POST',
    });
    return res.data;
  },
);

export const validateAndApprovePaymentThunk = createAsyncThunk(
  'business/validatePackagePayment',
  async (payload: {
    providerOrderId: string;
    paymentMethod: 'yogi_upi' | 'upi_utr' | 'razorpay' | 'sandbox';
    providerPaymentId?: string;
    signature?: string;
    upiUtrReference?: string;
    paidAmountPaise: number;
  }) => {
    const res = await apiRequest<{
      payment: PaymentRecord;
      subscription: BusinessSubscription | null;
    }>('/api/payments/validate-and-approve', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
);

export const createSandboxPaymentAndConfirm = createAsyncThunk(
  'business/sandboxPayment',
  async (payload: {
    businessId?: string | null;
    purpose: 'subscription' | 'token_topup' | 'campaign_funding';
    referenceId: string;
    customAmountPaise?: number;
  }) => {
    const orderRes = await apiRequest<PaymentRecord>('/api/payments/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const order = orderRes.data;
    const confirmRes = await apiRequest<{ payment: PaymentRecord }>('/api/payments/sandbox/confirm', {
      method: 'POST',
      body: JSON.stringify({
        idempotencyKey: `ui_${order.id}`,
        providerOrderId: order.providerOrderId,
        providerPaymentId: `pay_sim_${order.id.slice(-8)}`,
        eventStatus: 'captured',
      }),
    });
    return confirmRes.data.payment;
  },
);

export const createCampaignThunk = createAsyncThunk(
  'business/createCampaign',
  async (payload: Record<string, unknown>) => {
    const res = await apiRequest<{ campaign: Campaign }>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data.campaign;
  },
);

export const updateCampaignStatusThunk = createAsyncThunk(
  'business/updateCampaignStatus',
  async (payload: { campaignId: string; status: 'paused' | 'active' | 'completed' }) => {
    const res = await apiRequest<Campaign>(`/api/campaigns/${payload.campaignId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: payload.status }),
    });
    return res.data;
  },
);

export const refundCampaignThunk = createAsyncThunk(
  'business/refundCampaign',
  async (campaignId: string) => {
    const res = await apiRequest<{ refundedPaise: number; campaign: Campaign }>(
      `/api/campaigns/${campaignId}/refund`,
      { method: 'POST' },
    );
    return res.data;
  },
);

const businessSlice = createSlice({
  name: 'business',
  initialState,
  reducers: {
    setBusinessTokenBalance(state, action: { payload: number }) {
      state.tokenBalance = action.payload;
      if (state.profile) {
        state.profile.tokenBalance = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBillingOverview.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchBillingOverview.fulfilled, (state, action) => {
        Object.assign(state, action.payload);
        state.loading = false;
      })
      .addCase(fetchBillingOverview.rejected, (state) => {
        state.loading = false;
      })
      .addCase(fetchBusinessBootstrap.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchBusinessBootstrap.fulfilled, (state, action) => {
        Object.assign(state, action.payload);
        state.loading = false;
      })
      .addCase(fetchBusinessBootstrap.rejected, (state) => {
        state.loading = false;
      })
      .addCase(saveBusinessProfile.fulfilled, (state, action) => {
        state.profile = action.payload;
      })
      .addCase(uploadBrandAsset.fulfilled, (state, action) => {
        state.profile = action.payload;
      })
      .addCase(createCampaignThunk.fulfilled, (state, action) => {
        state.campaigns = [action.payload, ...state.campaigns];
      })
      .addCase(updateCampaignStatusThunk.fulfilled, (state, action) => {
        state.campaigns = state.campaigns.map((c) => (c.id === action.payload.id ? action.payload : c));
      })
      .addCase(fundCampaignFromWalletThunk.fulfilled, (state, action) => {
        state.campaigns = state.campaigns.map((c) =>
          c.id === action.payload.campaign.id ? action.payload.campaign : c,
        );
        state.walletBalancePaise = action.payload.walletBalancePaise;
        state.walletTransactions = [action.payload.walletTransaction, ...state.walletTransactions];
      })
      .addCase(refundCampaignThunk.fulfilled, (state, action) => {
        state.campaigns = state.campaigns.map((c) =>
          c.id === action.payload.campaign.id ? action.payload.campaign : c,
        );
      });
  },
});

export const { setBusinessTokenBalance } = businessSlice.actions;
export default businessSlice.reducer;
