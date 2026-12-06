import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice.js';
import workspacesReducer from './workspacesSlice.js';
import tasksReducer from './tasksSlice.js';
import analyticsReducer from './analyticsSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    workspaces: workspacesReducer,
    tasks: tasksReducer,
    analytics: analyticsReducer,
  },
});
