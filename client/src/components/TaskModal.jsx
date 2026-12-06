import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  updateTask,
  deleteTask,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
  addComment,
  deleteComment,
} from '../store/tasksSlice.js';
import { fetchAnalytics } from '../store/analyticsSlice.js';
import { fetchMembers } from '../store/workspacesSlice.js';
import RichTextEditor from './RichTextEditor.jsx';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const STATUS_LABEL = { Pending: 'Pending', Processing: 'In Progress', Done: 'Completed' };

// Convert stored UTC date to the value an <input type="date"> expects.
function toDateInput(d) {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10);
}

export default function TaskModal({ taskId, onClose }) {
  const dispatch = useDispatch();
  const task = useSelector((s) => s.tasks.items.find((t) => t.id === taskId));
  const activeId = useSelector((s) => s.workspaces.activeId);
  const members = useSelector((s) => s.workspaces.members);
  const me = useSelector((s) => s.auth.user);

  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [newSubtask, setNewSubtask] = useState('');
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    dispatch(fetchMembers(activeId));
  }, [dispatch, activeId]);

  if (!task) return null;

  const patch = (changes) =>
    dispatch(updateTask({ taskId, changes })).then(() =>
      dispatch(fetchAnalytics(activeId))
    );

  const saveText = () => {
    if (title !== task.title || description !== task.description) {
      patch({ title: title.trim() || task.title, description });
    }
  };

  const remove = () => {
    if (confirm('Delete this task?')) {
      dispatch(deleteTask(taskId)).then(() => {
        dispatch(fetchAnalytics(activeId));
        onClose();
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="mt-10 w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title */}
        <div className="mb-4 flex items-start gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveText}
            className="flex-1 border-b border-transparent text-lg font-semibold outline-none focus:border-slate-300"
          />
          <button
            onClick={onClose}
            className="text-xl leading-none text-slate-400 hover:text-slate-700"
          >
            ×
          </button>
        </div>

        {/* Meta row */}
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Status">
            <select
              value={task.status}
              onChange={(e) => patch({ status: e.target.value })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
            >
              {Object.keys(STATUS_LABEL).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Priority">
            <select
              value={task.priority}
              onChange={(e) => patch({ priority: e.target.value })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Due date">
            <input
              type="date"
              value={toDateInput(task.dueDate)}
              onChange={(e) =>
                patch({
                  dueDate: e.target.value
                    ? new Date(e.target.value).toISOString()
                    : null,
                })
              }
              className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </Field>

          <Field label="Assignee">
            <select
              value={task.assigneeId || ''}
              onChange={(e) => patch({ assigneeId: e.target.value || null })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name || m.user.email}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* Description */}
        <div className="mb-5">
          <p className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
            Description
          </p>
          <RichTextEditor
            value={description}
            onChange={setDescription}
            placeholder="Add a detailed description…"
          />
          <button
            onClick={saveText}
            className="mt-2 rounded bg-slate-800 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700"
          >
            Save description
          </button>
        </div>

        {/* Subtasks */}
        <div className="mb-5">
          <p className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
            Subtasks
          </p>
          <div className="space-y-1">
            {task.subtasks?.map((st) => (
              <div key={st.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={st.isCompleted}
                  onChange={(e) =>
                    dispatch(
                      toggleSubtask({
                        taskId,
                        subtaskId: st.id,
                        isCompleted: e.target.checked,
                      })
                    )
                  }
                />
                <span className={st.isCompleted ? 'text-slate-400 line-through' : ''}>
                  {st.title}
                </span>
                <button
                  onClick={() =>
                    dispatch(deleteSubtask({ taskId, subtaskId: st.id }))
                  }
                  className="ml-auto text-xs text-slate-300 hover:text-red-500"
                >
                  remove
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newSubtask.trim()) {
                dispatch(addSubtask({ taskId, title: newSubtask.trim() }));
                setNewSubtask('');
              }
            }}
            className="mt-2 flex gap-2"
          >
            <input
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder="Add a subtask"
              className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
            />
            <button className="rounded bg-slate-100 px-3 text-sm hover:bg-slate-200">
              Add
            </button>
          </form>
        </div>

        {/* Comments */}
        <div className="mb-5">
          <p className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
            Comments
          </p>
          <div className="space-y-2">
            {task.comments?.map((c) => (
              <div key={c.id} className="rounded-lg bg-slate-50 p-2 text-sm">
                <div className="mb-0.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    {c.user?.name || c.user?.email}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(c.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-slate-700">{c.content}</p>
                {c.userId === me?.id && (
                  <button
                    onClick={() =>
                      dispatch(deleteComment({ taskId, commentId: c.id }))
                    }
                    className="mt-1 text-[10px] text-slate-300 hover:text-red-500"
                  >
                    delete
                  </button>
                )}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newComment.trim()) {
                dispatch(addComment({ taskId, content: newComment.trim() }));
                setNewComment('');
              }
            }}
            className="mt-2 flex gap-2"
          >
            <input
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a comment…"
              className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
            />
            <button className="rounded bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700">
              Send
            </button>
          </form>
        </div>

        <div className="flex justify-between border-t border-slate-100 pt-3">
          <button
            onClick={remove}
            className="text-sm text-red-600 hover:underline"
          >
            Delete task
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-100 px-4 py-1.5 text-sm hover:bg-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase text-slate-400">
        {label}
      </span>
      {children}
    </label>
  );
}
