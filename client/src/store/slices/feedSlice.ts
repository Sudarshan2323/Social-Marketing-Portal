import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import { DEFAULT_FEED_RADIUS_KM } from '@/lib/geo';
import type { Campaign, CommentItem, FeedPost } from '@/types';

export interface FeedFilters {
  page: number;
  limit: number;
  q: string;
  category: string;
  occasion: string;
  stateId: string;
  districtId: string;
  cityId: string;
  radiusKm: number;
  rewardEnabled: 'all' | 'true';
}

interface CampaignPublicDetail {
  campaign: (Campaign & { remainingRewardPoolPaise: number }) | null;
  business: {
    id: string;
    name: string;
    categoryName: string;
    logoUrl: string | null;
    locationLabel: string;
    verificationStatus: string;
    websiteUrl: string;
  } | null;
  post: {
    id: string;
    slug?: string;
    campaignId?: string | null;
    title?: string;
    caption?: string;
    mediaUrl?: string;
    category?: string;
    ctaText?: string;
    destinationUrl?: string;
    authorName?: string;
    authorHandle?: string;
    authorLocationLabel?: string;
    occasionName?: string | null;
    likesCount: number;
    commentsCount: number;
    qualifiedViewsCount: number;
    sharesCount: number;
  } | null;
  viewerState: {
    hasLiked: boolean;
    isBookmarked?: boolean;
  };
}

interface FeedState {
  items: FeedPost[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  filters: FeedFilters;
  loading: boolean;
  error: string | null;
  activeCampaignDetail: CampaignPublicDetail | null;
  detailLoading: boolean;
  commentsByPost: Record<string, CommentItem[]>;
}

const initialState: FeedState = {
  items: [],
  pagination: { page: 1, limit: 12, total: 0, totalPages: 1 },
  filters: {
    page: 1,
    limit: 12,
    q: '',
    category: '',
    occasion: '',
    stateId: '',
    districtId: '',
    cityId: '',
    radiusKm: DEFAULT_FEED_RADIUS_KM,
    rewardEnabled: 'all',
  },
  loading: false,
  error: null,
  activeCampaignDetail: null,
  detailLoading: false,
  commentsByPost: {},
};

export const fetchFeedPosts = createAsyncThunk(
  'feed/fetchPosts',
  async (filters: Partial<FeedFilters> | undefined, { getState }) => {
    const current = (getState() as { feed: FeedState }).feed.filters;
    const merged = { ...current, ...filters };
    const params = new URLSearchParams();
    params.set('page', String(merged.page));
    params.set('limit', String(merged.limit));
    if (merged.q) params.set('q', merged.q);
    if (merged.category) params.set('category', merged.category);
    if (merged.occasion) params.set('occasion', merged.occasion);
    if (merged.stateId) params.set('stateId', merged.stateId);
    if (merged.districtId) params.set('districtId', merged.districtId);
    if (merged.cityId) params.set('cityId', merged.cityId);
    params.set('radiusKm', String(merged.radiusKm ?? DEFAULT_FEED_RADIUS_KM));
    const geoCoords = (getState() as { geo?: { coords?: { lat: number; lng: number } | null } }).geo?.coords;
    if (geoCoords) {
      params.set('lat', String(geoCoords.lat));
      params.set('lng', String(geoCoords.lng));
    }
    if (merged.rewardEnabled === 'true') params.set('rewardEnabled', 'true');

    const res = await apiRequest<FeedPost[]>(`/api/posts?${params.toString()}`);
    return {
      items: res.data,
      pagination: (res.meta?.pagination as FeedState['pagination']) ?? {
        page: 1,
        limit: 12,
        total: res.data.length,
        totalPages: 1,
      },
      filters: merged,
    };
  },
);

export const fetchPublicCampaignDetail = createAsyncThunk(
  'feed/fetchCampaignDetail',
  async (campaignId: string) => {
    const res = await apiRequest<CampaignPublicDetail>(`/api/campaigns/${campaignId}/public`);
    return res.data;
  },
);

export const fetchPublicPostDetail = createAsyncThunk(
  'feed/fetchPostDetail',
  async (idOrSlug: string) => {
    const res = await apiRequest<CampaignPublicDetail>(`/api/posts/${idOrSlug}/public`);
    return res.data;
  },
);

export const toggleLikePost = createAsyncThunk(
  'feed/toggleLike',
  async (payload: {
    postId: string;
    campaignId?: string | null;
    currentlyLiked: boolean;
    visitorSessionId?: string;
    shareCode?: string;
    refCode?: string;
  }) => {
    const endpoint = payload.currentlyLiked ? '/api/engagements/unlike' : '/api/engagements/like';
    const res = await apiRequest<{ liked: boolean; likesCount: number }>(endpoint, {
      method: 'POST',
      body: JSON.stringify({
        postId: payload.postId,
        ...(payload.campaignId ? { campaignId: payload.campaignId } : {}),
        visitorSessionId: payload.visitorSessionId,
        shareCode: payload.shareCode,
        refCode: payload.refCode,
      }),
    });
    return { postId: payload.postId, campaignId: payload.campaignId ?? null, ...res.data };
  },
);

export const toggleBookmarkPost = createAsyncThunk(
  'feed/toggleBookmark',
  async (postId: string) => {
    const res = await apiRequest<{ bookmarked: boolean }>(`/api/posts/${postId}/bookmark`, {
      method: 'POST',
    });
    return { postId, bookmarked: res.data.bookmarked };
  },
);

export const fetchPostComments = createAsyncThunk('feed/fetchComments', async (postId: string) => {
  const res = await apiRequest<CommentItem[]>(`/api/posts/${postId}/comments`);
  return { postId, comments: res.data };
});

export const addPostComment = createAsyncThunk(
  'feed/addComment',
  async (payload: {
    postId: string;
    body: string;
    visitorSessionId?: string;
    shareCode?: string;
    refCode?: string;
  }) => {
    const res = await apiRequest<CommentItem>(`/api/posts/${payload.postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({
        body: payload.body,
        ...(payload.visitorSessionId ? { visitorSessionId: payload.visitorSessionId } : {}),
        ...(payload.shareCode ? { shareCode: payload.shareCode } : {}),
        ...(payload.refCode ? { refCode: payload.refCode } : {}),
      }),
    });
    return { postId: payload.postId, comment: res.data };
  },
);

const feedSlice = createSlice({
  name: 'feed',
  initialState,
  reducers: {
    setFeedFilters(state, action: { payload: Partial<FeedFilters> }) {
      state.filters = { ...state.filters, ...action.payload };
    },
    resetFeedFilters(state) {
      state.filters = initialState.filters;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFeedPosts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFeedPosts.fulfilled, (state, action) => {
        state.items = action.payload.items;
        state.pagination = action.payload.pagination;
        state.filters = action.payload.filters;
        state.loading = false;
      })
      .addCase(fetchFeedPosts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Failed to load feed';
      })
      .addCase(fetchPublicCampaignDetail.pending, (state) => {
        state.detailLoading = true;
      })
      .addCase(fetchPublicCampaignDetail.fulfilled, (state, action) => {
        state.activeCampaignDetail = action.payload;
        state.detailLoading = false;
      })
      .addCase(fetchPublicCampaignDetail.rejected, (state) => {
        state.detailLoading = false;
      })
      .addCase(fetchPublicPostDetail.pending, (state) => {
        state.detailLoading = true;
      })
      .addCase(fetchPublicPostDetail.fulfilled, (state, action) => {
        state.activeCampaignDetail = action.payload;
        state.detailLoading = false;
      })
      .addCase(fetchPublicPostDetail.rejected, (state) => {
        state.detailLoading = false;
      })
      .addCase(toggleLikePost.fulfilled, (state, action) => {
        const { postId, campaignId, liked, likesCount } = action.payload;
        state.items = state.items.map((item) =>
          item.id === postId ? { ...item, hasLiked: liked, likesCount } : item,
        );
        if (
          state.activeCampaignDetail &&
          (state.activeCampaignDetail.post?.id === postId ||
            (campaignId && state.activeCampaignDetail.campaign?.id === campaignId))
        ) {
          state.activeCampaignDetail.viewerState.hasLiked = liked;
          if (state.activeCampaignDetail.post) {
            state.activeCampaignDetail.post.likesCount = likesCount;
          }
        }
      })
      .addCase(toggleBookmarkPost.fulfilled, (state, action) => {
        state.items = state.items.map((item) =>
          item.id === action.payload.postId
            ? { ...item, isBookmarked: action.payload.bookmarked }
            : item,
        );
      })
      .addCase(fetchPostComments.fulfilled, (state, action) => {
        state.commentsByPost[action.payload.postId] = action.payload.comments;
      })
      .addCase(addPostComment.fulfilled, (state, action) => {
        const existing = state.commentsByPost[action.payload.postId] ?? [];
        state.commentsByPost[action.payload.postId] = [action.payload.comment, ...existing];
        state.items = state.items.map((item) =>
          item.id === action.payload.postId
            ? { ...item, commentsCount: item.commentsCount + 1 }
            : item,
        );
      });
  },
});

export const { setFeedFilters, resetFeedFilters } = feedSlice.actions;
export default feedSlice.reducer;
