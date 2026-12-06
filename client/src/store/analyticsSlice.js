import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../api/axios.js';

export const fetchAnalytics = createAsyncThunk(
  'analytics/fetch',
  async (workspaceId) => {
    const { data } = await api.get(`/workspaces/${workspaceId}/analytics`);
    return data;
  }
);

const slice = createSlice({
  name: 'analytics',
  initialState: { data: null, status: 'idle' },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAnalytics.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchAnalytics.fulfilled, (state, action) => {
        state.data = action.payload;
        state.status = 'ready';
      });
  },
});

export default slice.reducer;
