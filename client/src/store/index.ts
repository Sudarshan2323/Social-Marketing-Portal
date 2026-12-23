import { configureStore } from '@reduxjs/toolkit';
import adminReducer from './slices/adminSlice';
import authReducer from './slices/authSlice';
import businessReducer from './slices/businessSlice';
import feedReducer from './slices/feedSlice';
import geoReducer from './slices/geoSlice';
import locationsReducer from './slices/locationsSlice';
import notificationsReducer from './slices/notificationsSlice';
import referralsReducer from './slices/referralsSlice';
import studioReducer from './slices/studioSlice';
import walletReducer from './slices/walletSlice';

export const store = configureStore({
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

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
