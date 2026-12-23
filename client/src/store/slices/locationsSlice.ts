import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import type { LocationTree } from '@/types';

interface LocationsState {
  tree: LocationTree;
  loading: boolean;
  loaded: boolean;
}

const initialState: LocationsState = {
  tree: { country: null, states: [], districts: [], cities: [] },
  loading: false,
  loaded: false,
};

export const fetchLocationTree = createAsyncThunk('locations/fetchTree', async () => {
  const res = await apiRequest<LocationTree>('/api/locations/tree');
  return res.data;
});

const locationsSlice = createSlice({
  name: 'locations',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchLocationTree.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchLocationTree.fulfilled, (state, action) => {
        state.tree = action.payload;
        state.loading = false;
        state.loaded = true;
      })
      .addCase(fetchLocationTree.rejected, (state) => {
        state.loading = false;
      });
  },
});

export default locationsSlice.reducer;
