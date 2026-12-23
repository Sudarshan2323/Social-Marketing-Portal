import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import type { AiCapabilities, GeneratedCreative, Occasion, PosterIntent, Template } from '@/types';

interface StudioState {
  occasions: Occasion[];
  templates: Template[];
  capabilities: AiCapabilities | null;
  creatives: GeneratedCreative[];
  loading: boolean;
  generating: boolean;
  publishing: boolean;
  activeCreative: GeneratedCreative | null;
}

const initialState: StudioState = {
  occasions: [],
  templates: [],
  capabilities: null,
  creatives: [],
  loading: false,
  generating: false,
  publishing: false,
  activeCreative: null,
};

export const fetchStudioData = createAsyncThunk('studio/fetchData', async () => {
  const [occRes, tplRes, capRes, crtRes] = await Promise.all([
    apiRequest<Occasion[]>('/api/templates/occasions'),
    apiRequest<Template[]>('/api/templates'),
    apiRequest<AiCapabilities>('/api/ai/capabilities'),
    apiRequest<GeneratedCreative[]>('/api/ai/creatives'),
  ]);
  return {
    occasions: occRes.data,
    templates: tplRes.data,
    capabilities: capRes.data,
    creatives: crtRes.data,
  };
});

export const generateStudioCreative = createAsyncThunk(
  'studio/generateCreative',
  async (payload: {
    businessId?: string | null;
    templateId?: string | null;
    occasionId?: string | null;
    occasionName?: string;
    intent: PosterIntent;
    category?: string;
    outputType: 'image_standard' | 'image_premium' | 'caption' | 'video_short';
    dimensions: '1:1' | '4:5' | '16:9' | '9:16';
    inputFields?: {
      senderName?: string;
      recipientName?: string;
      businessName?: string;
      headline?: string;
      offerText?: string;
      description?: string;
      contactInfo?: string;
      ctaText?: string;
      logoUrl?: string | null;
      primaryColor?: string;
      locationText?: string;
      eyebrowText?: string;
      taglineText?: string;
      badgeText?: string;
    };
    saveAsDraft?: boolean;
  }) => {
    const res = await apiRequest<{ creative: GeneratedCreative; tokenBalance: number }>(
      '/api/ai/generate',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  },
);

export const updateCreativeThunk = createAsyncThunk(
  'studio/updateCreative',
  async (payload: {
    id: string;
    generatedCaption?: string;
    inputFields?: Partial<GeneratedCreative['inputFields']>;
  }) => {
    const res = await apiRequest<GeneratedCreative>(`/api/ai/creatives/${payload.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        generatedCaption: payload.generatedCaption,
        inputFields: payload.inputFields,
      }),
    });
    return res.data;
  },
);

export const publishCreativeToFeedThunk = createAsyncThunk(
  'studio/publishToFeed',
  async (creativeId: string) => {
    const res = await apiRequest<{ id: string }>(`/api/ai/creatives/${creativeId}/publish`, {
      method: 'POST',
    });
    return { creativeId, postId: res.data.id };
  },
);

const studioSlice = createSlice({
  name: 'studio',
  initialState,
  reducers: {
    setActiveCreative(state, action: { payload: GeneratedCreative | null }) {
      state.activeCreative = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStudioData.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchStudioData.fulfilled, (state, action) => {
        state.occasions = action.payload.occasions;
        state.templates = action.payload.templates;
        state.capabilities = action.payload.capabilities;
        state.creatives = action.payload.creatives;
        state.loading = false;
      })
      .addCase(fetchStudioData.rejected, (state) => {
        state.loading = false;
      })
      .addCase(generateStudioCreative.pending, (state) => {
        state.generating = true;
      })
      .addCase(generateStudioCreative.fulfilled, (state, action) => {
        state.generating = false;
        state.activeCreative = action.payload.creative;
        state.creatives = [action.payload.creative, ...state.creatives];
      })
      .addCase(generateStudioCreative.rejected, (state) => {
        state.generating = false;
      })
      .addCase(updateCreativeThunk.fulfilled, (state, action) => {
        state.activeCreative = action.payload;
        state.creatives = state.creatives.map((c) => (c.id === action.payload.id ? action.payload : c));
      })
      .addCase(publishCreativeToFeedThunk.pending, (state) => {
        state.publishing = true;
      })
      .addCase(publishCreativeToFeedThunk.fulfilled, (state, action) => {
        state.publishing = false;
        if (state.activeCreative?.id === action.payload.creativeId) {
          state.activeCreative.status = 'published';
          state.activeCreative.publishedPostId = action.payload.postId;
        }
        state.creatives = state.creatives.map((c) =>
          c.id === action.payload.creativeId
            ? { ...c, status: 'published', publishedPostId: action.payload.postId }
            : c,
        );
      })
      .addCase(publishCreativeToFeedThunk.rejected, (state) => {
        state.publishing = false;
      });
  },
});

export const { setActiveCreative } = studioSlice.actions;
export default studioSlice.reducer;
