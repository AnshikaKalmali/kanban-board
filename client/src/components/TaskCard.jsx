const PRIORITY = {
  LOW: 'bg-slate-100 text-slate-600',
  MEDIUM: 'bg-blue-100 text-blue-700',
  HIGH: 'bg-amber-100 text-amber-700',
  URGENT: 'bg-red-100 text-red-700',
};

function isOverdue(task) {
  return task.status !== 'Done' && task.dueDate && new Date(task.dueDate) < new Date();
}

function initials(user) {
  if (!user) return '?';
  const base = user.name || user.email;
  return base.slice(0, 2).toUpperCase();
}

export default function TaskCard({ task, dragging, onOpen }) {
  const done = task.subtasks?.filter((s) => s.isCompleted).length || 0;
  const total = task.subtasks?.length || 0;
  const overdue = isOverdue(task);

  return (
    <div
      onClick={onOpen}
      className={`cursor-pointer rounded-lg border bg-white p-3 shadow-sm transition ${
        dragging ? 'rotate-1 border-blue-300 shadow-md' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-slate-800">{task.title}</p>
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY[task.priority]}`}
        >
          {task.priority}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
        {task.dueDate && (
          <span
            className={`rounded px-1.5 py-0.5 ${
              overdue ? 'bg-red-50 text-red-600' : 'bg-slate-50'
            }`}
          >
            {overdue ? '⚠ ' : '📅 '}
            {new Date(task.dueDate).toLocaleDateString()}
          </span>
        )}
        {total > 0 && (
          <span className="rounded bg-slate-50 px-1.5 py-0.5">
            ☑ {done}/{total}
          </span>
        )}
        {task.comments?.length > 0 && (
          <span className="rounded bg-slate-50 px-1.5 py-0.5">
            💬 {task.comments.length}
          </span>
        )}
        {task.assignee && (
          <span
            className="ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[10px] font-semibold text-blue-700"
            title={task.assignee.name || task.assignee.email}
          >
            {initials(task.assignee)}
          </span>
        )}
      </div>
    </div>
  );
}
