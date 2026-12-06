import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../store/authSlice.js';
import {
  fetchWorkspaces,
  setActiveWorkspace,
  createWorkspace,
  activeWorkspace,
} from '../store/workspacesSlice.js';
import {
  fetchTasks,
  clearTasks,
  taskCreated,
  taskUpdated,
  taskDeleted,
} from '../store/tasksSlice.js';
import { fetchAnalytics } from '../store/analyticsSlice.js';
import { connectSocket, getSocket } from '../socket.js';
import Board from './Board.jsx';
import Dashboard from './Dashboard.jsx';
import Members from './Members.jsx';

export default function Layout() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const workspaces = useSelector((s) => s.workspaces.list);
  const activeId = useSelector((s) => s.workspaces.activeId);
  const ws = useSelector(activeWorkspace);
  const [tab, setTab] = useState('board');

  // Load the user's workspaces once.
  useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  // Connect the socket once and register real-time listeners.
  useEffect(() => {
    const socket = connectSocket();
    const onCreated = (t) => dispatch(taskCreated(t));
    const onUpdated = (t) => dispatch(taskUpdated(t));
    const onDeleted = (p) => dispatch(taskDeleted(p));
    socket.on('task_created', onCreated);
    socket.on('task_updated', onUpdated);
    socket.on('task_deleted', onDeleted);
    return () => {
      socket.off('task_created', onCreated);
      socket.off('task_updated', onUpdated);
      socket.off('task_deleted', onDeleted);
    };
  }, [dispatch]);

  // When the active workspace changes: join its room and load its data.
  useEffect(() => {
    if (!activeId) return;
    const socket = getSocket();
    socket.emit('workspace:join', activeId);
    dispatch(clearTasks());
    dispatch(fetchTasks(activeId));
    dispatch(fetchAnalytics(activeId));
    return () => socket.emit('workspace:leave', activeId);
  }, [activeId, dispatch]);

  const onCreateWorkspace = () => {
    const name = prompt('New workspace name:');
    if (name?.trim()) dispatch(createWorkspace(name.trim()));
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <span className="text-lg font-bold">🚀 Kanban</span>

          <select
            value={activeId || ''}
            onChange={(e) => dispatch(setActiveWorkspace(e.target.value))}
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          >
            {workspaces.length === 0 && <option value="">No workspaces</option>}
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <button
            onClick={onCreateWorkspace}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-50"
          >
            + Workspace
          </button>

          <nav className="ml-2 flex gap-1">
            {['board', 'dashboard', 'members'].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-sm capitalize ${
                  tab === t
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-slate-500">
              {user?.name || user?.email}
              {ws?.myRole && (
                <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  {ws.myRole}
                </span>
              )}
            </span>
            <button
              onClick={() => dispatch(logout())}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {!activeId ? (
          <div className="rounded-xl bg-white p-10 text-center text-slate-500 shadow-sm">
            Create a workspace to get started.
          </div>
        ) : tab === 'board' ? (
          <Board />
        ) : tab === 'dashboard' ? (
          <Dashboard />
        ) : (
          <Members />
        )}
      </main>
    </div>
  );
}
