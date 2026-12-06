import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMembers, inviteMember } from '../store/workspacesSlice.js';
import { activeWorkspace } from '../store/workspacesSlice.js';

export default function Members() {
  const dispatch = useDispatch();
  const activeId = useSelector((s) => s.workspaces.activeId);
  const members = useSelector((s) => s.workspaces.members);
  const inviteError = useSelector((s) => s.workspaces.inviteError);
  const ws = useSelector(activeWorkspace);
  const isAdmin = ws?.myRole === 'ADMIN';

  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');

  useEffect(() => {
    if (activeId) dispatch(fetchMembers(activeId));
  }, [activeId, dispatch]);

  const invite = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    dispatch(inviteMember({ workspaceId: activeId, email: email.trim(), role })).then(
      (r) => {
        if (!r.error) setEmail('');
      }
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-xl bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-slate-700">
          Members ({members.length})
        </h3>
        <div className="divide-y divide-slate-100">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-slate-800">
                  {m.user.name || m.user.email}
                </p>
                <p className="text-xs text-slate-400">{m.user.email}</p>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  m.role === 'ADMIN'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {m.role}
              </span>
            </div>
          ))}
        </div>
      </div>

      {isAdmin ? (
        <form onSubmit={invite} className="rounded-xl bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
            Invite a member
          </h3>
          <p className="mb-3 text-xs text-slate-400">
            The person must already have an account. Enter their email to add
            them to this workspace.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
            >
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              Invite
            </button>
          </div>
          {inviteError && (
            <p className="mt-2 text-sm text-red-600">{inviteError}</p>
          )}
        </form>
      ) : (
        <p className="rounded-xl bg-white p-5 text-sm text-slate-500 shadow-sm">
          Only workspace admins can invite members.
        </p>
      )}
    </div>
  );
}
