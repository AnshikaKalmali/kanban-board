import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../api/axios.js';

export const fetchWorkspaces = createAsyncThunk('workspaces/fetchAll', async () => {
  const { data } = await api.get('/workspaces');
  return data;
});

export const createWorkspace = createAsyncThunk(
  'workspaces/create',
  async (name) => {
    const { data } = await api.post('/workspaces', { name });
    return data;
  }
);

export const fetchMembers = createAsyncThunk(
  'workspaces/fetchMembers',
  async (workspaceId) => {
    const { data } = await api.get(`/workspaces/${workspaceId}/members`);
    return data;
  }
);

export const inviteMember = createAsyncThunk(
  'workspaces/invite',
  async ({ workspaceId, email, role }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/workspaces/${workspaceId}/invite`, {
        email,
        role,
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Invite failed');
    }
  }
);

const slice = createSlice({
  name: 'workspaces',
  initialState: {
    list: [],
    activeId: null,
    members: [],
    status: 'idle',
    inviteError: null,
  },
  reducers: {
    setActiveWorkspace(state, action) {
      state.activeId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.list = action.payload;
        state.status = 'ready';
        if (!state.activeId && action.payload.length) {
          state.activeId = action.payload[0].id;
        }
      })
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.list.push({ ...action.payload, myRole: 'ADMIN' });
        state.activeId = action.payload.id;
      })
      .addCase(fetchMembers.fulfilled, (state, action) => {
        state.members = action.payload;
      })
      .addCase(inviteMember.pending, (state) => {
        state.inviteError = null;
      })
      .addCase(inviteMember.fulfilled, (state, action) => {
        state.members.push(action.payload);
      })
      .addCase(inviteMember.rejected, (state, action) => {
        state.inviteError = action.payload;
      });
  },
});

export const { setActiveWorkspace } = slice.actions;
export const activeWorkspace = (state) =>
  state.workspaces.list.find((w) => w.id === state.workspaces.activeId) || null;
export default slice.reducer;
