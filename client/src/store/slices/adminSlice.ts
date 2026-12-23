import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import type {
  AdminAuditLog,
  AdminPostItem,
  Business,
  BusinessSubscription,
  Campaign,
  LocationItem,
  Occasion,
  PaymentRecord,
  PlatformSettings,
  ReportItem,
  RewardTransaction,
  SubscriptionPlan,
  Template,
  TokenTransaction,
  User,
  WithdrawalRecord,
} from '@/types';

interface AdminState {
  analytics: {
    range?: 'day' | 'week' | 'month' | 'year' | 'custom';
    rangeLabel?: string;
    summary: Record<string, number>;
    userSourceBreakdown?: Array<{
      key: 'direct' | 'referral' | 'business_upgrade';
      name: string;
      value: number;
    }>;
    campaignsByStatus: Array<{ status: string; count: number }>;
  } | null;
  settings: PlatformSettings | null;
  users: User[];
  businesses: Business[];
  campaigns: Campaign[];
  posts: AdminPostItem[];
  rewards: RewardTransaction[];
  withdrawals: WithdrawalRecord[];
  payments: PaymentRecord[];
  tokenLedger: TokenTransaction[];
  plans: SubscriptionPlan[];
  subscriptions: BusinessSubscription[];
  templates: Template[];
  occasions: Occasion[];
  locations: LocationItem[];
  reports: ReportItem[];
  fraudSignals: Array<{
    id: string;
    campaignTitle: string;
    eventType: string;
    validationStatus: string;
    validationReason: string;
    createdAt: string;
  }>;
  auditLogs: AdminAuditLog[];
  loading: boolean;
}

const initialState: AdminState = {
  analytics: null,
  settings: null,
  users: [],
  businesses: [],
  campaigns: [],
  posts: [],
  rewards: [],
  withdrawals: [],
  payments: [],
  tokenLedger: [],
  plans: [],
  subscriptions: [],
  templates: [],
  occasions: [],
  locations: [],
  reports: [],
  fraudSignals: [],
  auditLogs: [],
  loading: false,
};

export const fetchAdminAnalyticsRange = createAsyncThunk(
  'admin/fetchAnalyticsRange',
  async (params: { range: 'day' | 'week' | 'month' | 'year' | 'custom'; from?: string; to?: string }) => {
    const qs = new URLSearchParams({ range: params.range });
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    const res = await apiRequest<AdminState['analytics']>(`/api/analytics/admin?${qs.toString()}`);
    return res.data;
  },
);

export const fetchAdminWorkspace = createAsyncThunk('admin/fetchWorkspace', async () => {
  const [
    analyticsRes,
    settingsRes,
    usersRes,
    businessesRes,
    campaignsRes,
    postsRes,
    rewardsRes,
    withdrawalsRes,
    paymentsRes,
    tokensRes,
    plansRes,
    subscriptionsRes,
    templatesRes,
    occasionsRes,
    locationsRes,
    reportsRes,
    fraudRes,
    auditRes,
  ] = await Promise.all([
    apiRequest<AdminState['analytics']>('/api/analytics/admin'),
    apiRequest<PlatformSettings>('/api/admin/settings'),
    apiRequest<User[]>('/api/admin/users'),
    apiRequest<Business[]>('/api/admin/businesses'),
    apiRequest<Campaign[]>('/api/admin/campaigns'),
    apiRequest<AdminPostItem[]>('/api/admin/posts'),
    apiRequest<RewardTransaction[]>('/api/admin/rewards'),
    apiRequest<WithdrawalRecord[]>('/api/admin/withdrawals'),
    apiRequest<PaymentRecord[]>('/api/admin/payments'),
    apiRequest<TokenTransaction[]>('/api/admin/tokens/ledger'),
    apiRequest<SubscriptionPlan[]>('/api/admin/plans'),
    apiRequest<BusinessSubscription[]>('/api/admin/subscriptions'),
    apiRequest<Template[]>('/api/admin/templates'),
    apiRequest<Occasion[]>('/api/admin/occasions'),
    apiRequest<LocationItem[]>('/api/admin/locations'),
    apiRequest<ReportItem[]>('/api/moderation/reports'),
    apiRequest<AdminState['fraudSignals']>('/api/admin/fraud-signals'),
    apiRequest<AdminAuditLog[]>('/api/admin/audit-logs'),
  ]);

  return {
    analytics: analyticsRes.data,
    settings: settingsRes.data,
    users: usersRes.data,
    businesses: businessesRes.data,
    campaigns: campaignsRes.data,
    posts: postsRes.data,
    rewards: rewardsRes.data,
    withdrawals: withdrawalsRes.data,
    payments: paymentsRes.data,
    tokenLedger: tokensRes.data,
    plans: plansRes.data,
    subscriptions: subscriptionsRes.data,
    templates: templatesRes.data,
    occasions: occasionsRes.data,
    locations: locationsRes.data,
    reports: reportsRes.data,
    fraudSignals: fraudRes.data,
    auditLogs: auditRes.data,
  };
});

const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminWorkspace.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAdminWorkspace.fulfilled, (state, action) => {
        Object.assign(state, action.payload);
        state.loading = false;
      })
      .addCase(fetchAdminAnalyticsRange.fulfilled, (state, action) => {
        state.analytics = action.payload;
      })
      .addCase(fetchAdminWorkspace.rejected, (state) => {
        state.loading = false;
      });
  },
});

export default adminSlice.reducer;
