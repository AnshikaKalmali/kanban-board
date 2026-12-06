import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../api/axios.js';

export const STATUSES = ['Pending', 'Processing', 'Done'];

export const fetchTasks = createAsyncThunk('tasks/fetch', async (workspaceId) => {
  const { data } = await api.get(`/workspaces/${workspaceId}/tasks`);
  return data;
});

export const createTask = createAsyncThunk(
  'tasks/create',
  async ({ workspaceId, ...fields }) => {
    const { data } = await api.post(`/workspaces/${workspaceId}/tasks`, fields);
    return data;
  }
);

export const updateTask = createAsyncThunk(
  'tasks/update',
  async ({ taskId, changes }) => {
    const { data } = await api.put(`/tasks/${taskId}`, changes);
    return data;
  }
);

export const deleteTask = createAsyncThunk('tasks/delete', async (taskId) => {
  await api.delete(`/tasks/${taskId}`);
  return taskId;
});

// Subtasks
export const addSubtask = createAsyncThunk(
  'tasks/addSubtask',
  async ({ taskId, title }) => {
    const { data } = await api.post(`/tasks/${taskId}/subtasks`, { title });
    return data;
  }
);
export const toggleSubtask = createAsyncThunk(
  'tasks/toggleSubtask',
  async ({ taskId, subtaskId, isCompleted }) => {
    const { data } = await api.put(`/tasks/${taskId}/subtasks/${subtaskId}`, {
      isCompleted,
    });
    return data;
  }
);
export const deleteSubtask = createAsyncThunk(
  'tasks/deleteSubtask',
  async ({ taskId, subtaskId }) => {
    const { data } = await api.delete(`/tasks/${taskId}/subtasks/${subtaskId}`);
    return data;
  }
);

// Comments
export const addComment = createAsyncThunk(
  'tasks/addComment',
  async ({ taskId, content }) => {
    const { data } = await api.post(`/tasks/${taskId}/comments`, { content });
    return data;
  }
);
export const deleteComment = createAsyncThunk(
  'tasks/deleteComment',
  async ({ taskId, commentId }) => {
    const { data } = await api.delete(`/tasks/${taskId}/comments/${commentId}`);
    return data;
  }
);

function upsert(items, task) {
  const idx = items.findIndex((t) => t.id === task.id);
  if (idx === -1) items.push(task);
  else items[idx] = task;
}

const slice = createSlice({
  name: 'tasks',
  initialState: { items: [], status: 'idle', error: null },
  reducers: {
    // Real-time socket events from the server.
    taskCreated(state, action) {
      upsert(state.items, action.payload);
    },
    taskUpdated(state, action) {
      upsert(state.items, action.payload);
    },
    taskDeleted(state, action) {
      state.items = state.items.filter((t) => t.id !== action.payload.id);
    },
    clearTasks(state) {
      state.items = [];
    },
    // Optimistic local move so the board feels instant during a drag.
    moveTaskLocal(state, action) {
      const { taskId, destStatus, destIndex } = action.payload;
      const task = state.items.find((t) => t.id === taskId);
      if (!task) return;
      const srcStatus = task.status;

      const col = (s) =>
        state.items
          .filter((t) => t.status === s && t.id !== taskId)
          .sort((a, b) => a.order - b.order);

      task.status = destStatus;
      const dest = col(destStatus);
      dest.splice(destIndex, 0, task);
      dest.forEach((t, i) => {
        t.order = i;
      });
      if (srcStatus !== destStatus) {
        col(srcStatus).forEach((t, i) => {
          t.order = i;
        });
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.items = action.payload;
        state.status = 'ready';
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.items = state.items.filter((t) => t.id !== action.payload);
      });

    // All of these return a full task object -> upsert it.
    for (const thunk of [
      createTask,
      updateTask,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      addComment,
      deleteComment,
    ]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        if (action.payload?.id) upsert(state.items, action.payload);
      });
    }
  },
});

export const { taskCreated, taskUpdated, taskDeleted, clearTasks, moveTaskLocal } =
  slice.actions;

export const selectTasksByStatus = (status) => (state) =>
  state.tasks.items
    .filter((t) => t.status === status)
    .slice()
    .sort((a, b) => a.order - b.order);

export default slice.reducer;
