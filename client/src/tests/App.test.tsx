import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/AuthPages';
import { SettingsActivityPage } from '@/pages/SettingsActivityPage';
import authReducer from '@/store/slices/authSlice';
import geoReducer from '@/store/slices/geoSlice';
import locationsReducer from '@/store/slices/locationsSlice';
import feedReducer from '@/store/slices/feedSlice';
import referralsReducer from '@/store/slices/referralsSlice';
import walletReducer from '@/store/slices/walletSlice';
import businessReducer from '@/store/slices/businessSlice';
import studioReducer from '@/store/slices/studioSlice';
import notificationsReducer from '@/store/slices/notificationsSlice';
import adminReducer from '@/store/slices/adminSlice';

vi.mock('@/lib/api', () => ({
  apiRequest: vi.fn().mockResolvedValue({
    data: [],
    meta: { pagination: { page: 1, limit: 12, total: 0, totalPages: 1 } },
  }),
  setClientAuthTokens: vi.fn(),
  getClientAccessToken: vi.fn(() => null),
  setClientGeoCoords: vi.fn(),
  getClientGeoCoords: vi.fn(() => null),
}));

function renderWithRedux(ui: React.ReactElement) {
  const testStore = configureStore({
    reducer: {
      auth: authReducer,
      geo: geoReducer,
      locations: locationsReducer,
      feed: feedReducer,
      referrals: referralsReducer,
      wallet: walletReducer,
      business: businessReducer,
      studio: studioReducer,
      notifications: notificationsReducer,
      admin: adminReducer,
    },
  });

  return render(
    <Provider store={testStore}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  );
}

describe('PracharSetu Client Components', () => {
  it('renders redesigned Montra-style landing page plans and transparency notice', async () => {
    renderWithRedux(<LandingPage />);
    expect(await screen.findByRole('heading', { name: /Choose a perfect plan/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Top-Up/i })).not.toBeInTheDocument();
    expect(screen.getByText(/₹199/)).toBeInTheDocument();
    expect(screen.getByText(/₹499/)).toBeInTheDocument();
    expect(screen.getByText(/₹999/)).toBeInTheDocument();
    expect(screen.getByText(/DATA_STORE_MODE=memory/i)).toBeInTheDocument();
  });

  it('renders login page with one-click demo role shortcuts', () => {
    renderWithRedux(<LoginPage />);
    expect(screen.getByText(/Sign in to PracharSetu/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Public User/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Business/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Super Admin/i })).toBeInTheDocument();
  });

  it('renders Instagram-style Settings and activity screen for signed-in users', () => {
    const testStore = configureStore({
      reducer: {
        auth: authReducer,
        geo: geoReducer,
        locations: locationsReducer,
        feed: feedReducer,
        referrals: referralsReducer,
        wallet: walletReducer,
        business: businessReducer,
        studio: studioReducer,
        notifications: notificationsReducer,
        admin: adminReducer,
      },
      preloadedState: {
        auth: {
          user: {
            id: 'usr_biz_1',
            name: 'Rajesh Joshi',
            handle: 'rajesh.joshi',
            email: 'business@pracharsetu.in',
            phone: '9800000002',
            role: 'business' as const,
            status: 'active' as const,
            phoneVerified: true,
            emailVerified: true,
            avatarUrl: null,
            bio: '',
            tokenBalance: 499,
            activeSubscriptionId: null,
            preferredLocation: {
              countryId: 'loc_in',
              stateId: 'loc_mh',
              districtId: 'loc_mh_pune',
              cityId: 'loc_city_pune',
              label: 'Pune City',
            },
            consentMarketing: true,
            createdAt: new Date().toISOString(),
          },
          status: 'authenticated' as const,
          initialized: true,
          error: null,
          otpChallenge: null,
        },
        locations: {
          tree: { country: null, states: [], districts: [], talukas: [], cities: [] },
          loaded: true,
          loading: false,
        },
      },
    });

    render(
      <Provider store={testStore}>
        <MemoryRouter>
          <SettingsActivityPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByRole('heading', { name: /Settings and activity/i })).toBeInTheDocument();
    expect(screen.getByText(/Personal Details & Preferred Location/i)).toBeInTheDocument();
    expect(screen.queryByText(/Accounts Center/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Search/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Export My Data/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Saved$/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Campaigns & Reach Range/i)).toBeInTheDocument();
  });
});
