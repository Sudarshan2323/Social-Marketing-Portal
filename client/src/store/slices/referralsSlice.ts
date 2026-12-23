import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import type { ShareLinkSummary } from '@/types';

interface ReferralsState {
  myLinks: ShareLinkSummary[];
  loading: boolean;
  lastGeneratedLink: { code: string; sharePath: string; campaignId: string } | null;
  analytics: {
    summary: {
      shareLinksCreated: number;
      referralClicks: number;
      attributedRegistrations: number;
      validAttributedLikes: number;
      validAttributedComments?: number;
      validAttributedViews: number;
      pendingRewardsPaise: number;
      approvedRewardsPaise?: number;
      availableRewardsPaise: number;
      withdrawnTotalPaise: number;
    };
    byCampaign: Array<{
      campaignId: string;
      campaignTitle: string;
      clicks: number;
      uniqueVisitors: number;
      attributedLikes: number;
      attributedComments?: number;
      attributedViews: number;
    }>;
  } | null;
}

const initialState: ReferralsState = {
  myLinks: [],
  loading: false,
  lastGeneratedLink: null,
  analytics: null,
};

export const fetchMyReferrals = createAsyncThunk('referrals/fetchMy', async () => {
  const [linksRes, analyticsRes] = await Promise.all([
    apiRequest<ShareLinkSummary[]>('/api/referrals/my'),
    apiRequest<ReferralsState['analytics']>('/api/analytics/public'),
  ]);
  return { links: linksRes.data, analytics: analyticsRes.data };
});

export const createShareLink = createAsyncThunk(
  'referrals/createShareLink',
  async (target: string | { campaignId?: string; postId?: string }) => {
    const body = typeof target === 'string' ? { campaignId: target } : target;
    const res = await apiRequest<{
      code: string;
      referralCode?: string;
      sharePath: string;
      campaignId: string;
      postId?: string;
    }>('/api/referrals/share', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },
);

const referralsSlice = createSlice({
  name: 'referrals',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyReferrals.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchMyReferrals.fulfilled, (state, action) => {
        state.myLinks = action.payload.links;
        state.analytics = action.payload.analytics;
        state.loading = false;
      })
      .addCase(fetchMyReferrals.rejected, (state) => {
        state.loading = false;
      })
      .addCase(createShareLink.fulfilled, (state, action) => {
        state.lastGeneratedLink = action.payload;
      });
  },
});

export default referralsSlice.reducer;
