import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { setClientGeoCoords } from '@/lib/api';
import {
  DEFAULT_FEED_RADIUS_KM,
  requestBrowserGeolocation,
  type DeviceGeoCoords,
} from '@/lib/geo';

interface GeoState {
  coords: DeviceGeoCoords | null;
  status: 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';
  error: string | null;
  radiusKm: number;
}

const initialState: GeoState = {
  coords: null,
  status: 'idle',
  error: null,
  radiusKm: DEFAULT_FEED_RADIUS_KM,
};

export const requestDeviceGps = createAsyncThunk(
  'geo/requestDeviceGps',
  async (_arg, { rejectWithValue }) => {
    try {
      const coords = await requestBrowserGeolocation();
      setClientGeoCoords({
        lat: coords.lat,
        lng: coords.lng,
        accuracyMeters: coords.accuracyMeters,
      });
      return coords;
    } catch (err) {
      setClientGeoCoords(null);
      return rejectWithValue(
        err instanceof Error ? err.message : 'Enable device GPS to continue.',
      );
    }
  },
);

const geoSlice = createSlice({
  name: 'geo',
  initialState,
  reducers: {
    setViewerRadiusKm(state, action: { payload: number }) {
      state.radiusKm = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(requestDeviceGps.pending, (state) => {
        state.status = 'requesting';
        state.error = null;
      })
      .addCase(requestDeviceGps.fulfilled, (state, action) => {
        state.coords = action.payload;
        state.status = 'granted';
        state.error = null;
      })
      .addCase(requestDeviceGps.rejected, (state, action) => {
        const message =
          typeof action.payload === 'string'
            ? action.payload
            : action.error.message ?? 'Location permission required.';
        state.coords = null;
        state.status = message.toLowerCase().includes('not supported') ? 'unavailable' : 'denied';
        state.error = message;
      });
  },
});

export const { setViewerRadiusKm } = geoSlice.actions;
export default geoSlice.reducer;
