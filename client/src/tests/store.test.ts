import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it } from 'vitest';
import authReducer, { clearAuthError } from '@/store/slices/authSlice';
import feedReducer, { resetFeedFilters, setFeedFilters } from '@/store/slices/feedSlice';
import studioReducer, { setActiveCreative } from '@/store/slices/studioSlice';
import businessReducer, { setBusinessTokenBalance } from '@/store/slices/businessSlice';

function createTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      feed: feedReducer,
      studio: studioReducer,
      business: businessReducer,
    },
  });
}

describe('Redux Store Slices', () => {
  it('updates and resets feed location and search filters cleanly', () => {
    const store = createTestStore();
    store.dispatch(
      setFeedFilters({
        q: 'Diwali',
        occasion: 'Diwali',
        stateId: 'loc_mh',
        districtId: 'loc_mh_pune',
        cityId: 'loc_city_pune',
        rewardEnabled: 'true',
      }),
    );

    expect(store.getState().feed.filters.q).toBe('Diwali');
    expect(store.getState().feed.filters.occasion).toBe('Diwali');
    expect(store.getState().feed.filters.cityId).toBe('loc_city_pune');
    expect(store.getState().feed.filters.rewardEnabled).toBe('true');

    store.dispatch(resetFeedFilters());
    expect(store.getState().feed.filters.q).toBe('');
    expect(store.getState().feed.filters.occasion).toBe('');
    expect(store.getState().feed.filters.cityId).toBe('');
    expect(store.getState().feed.filters.rewardEnabled).toBe('all');
  });

  it('clears auth errors and manages active studio creative state', () => {
    const store = createTestStore();
    store.dispatch(clearAuthError());
    expect(store.getState().auth.error).toBeNull();

    store.dispatch(
      setActiveCreative({
        id: 'crt_1',
        businessId: null,
        ownerUserId: 'usr_pub_1',
        templateId: null,
        occasionId: 'occ_holi',
        occasionName: 'Holi Celebration',
        intent: 'wishing',
        category: 'Festival & Wishes',
        outputType: 'image_standard',
        dimensions: '1:1',
        inputFields: {
          senderName: 'Aarav Kulkarni',
          headline: 'Holi Special',
          description: 'Desc',
        },
        generatedImageUrl: '/uploads/test.svg',
        generatedVideoUrl: null,
        mediaType: 'image',
        generatedCaption: 'Holi Special caption',
        generatedHashtags: ['#Holi'],
        providerUsed: 'nano_banana_3',
        providerMode: 'mock',
        tokenCost: 25,
        status: 'ready',
        errorMessage: null,
        attachedCampaignId: null,
        publishedPostId: null,
        createdAt: new Date().toISOString(),
      }),
    );
    expect(store.getState().studio.activeCreative?.id).toBe('crt_1');

    store.dispatch(setBusinessTokenBalance(12));
    expect(store.getState().business.profile).toBeNull();
  });
});
