import { prisma } from '../prisma.js';

/**
 * Aggregated statistics for a workspace's analytics dashboard.
 * Returns summary counts, a completed-over-time series (for the line chart)
 * and a distribution-by-assignee breakdown (for the pie chart).
 */
export async function buildAnalytics(workspaceId) {
  const tasks = await prisma.task.findMany({
    where: { workspaceId },
    include: { assignee: { select: { id: true, name: true, email: true } } },
  });

  const now = new Date();

  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'Done').length;
  const processing = tasks.filter((t) => t.status === 'Processing').length;
  const pending = tasks.filter((t) => t.status === 'Pending').length;

  // Overdue = past due date AND not already Done (dueDate stored in UTC).
  const overdue = tasks.filter(
    (t) => t.status !== 'Done' && t.dueDate && new Date(t.dueDate) < now
  ).length;

  const completionPercentage =
    total === 0 ? 0 : Math.round((completed / total) * 100);

  // Completed-over-time: group Done tasks by the UTC day of their last update
  // (used as a proxy for completion date), covering the last 14 days.
  const days = 14;
  const buckets = new Map();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i);
    buckets.set(dayKey(d), 0);
  }
  for (const t of tasks) {
    if (t.status !== 'Done') continue;
    const key = dayKey(new Date(t.updatedAt));
    if (buckets.has(key)) buckets.set(key, buckets.get(key) + 1);
  }
  const completedOverTime = [...buckets.entries()].map(([date, count]) => ({
    date,
    count,
  }));

  // Distribution by assignee (for the pie chart); unassigned grouped together.
  const byAssignee = new Map();
  for (const t of tasks) {
    const label = t.assignee
      ? t.assignee.name || t.assignee.email
      : 'Unassigned';
    byAssignee.set(label, (byAssignee.get(label) || 0) + 1);
  }
  const distributionByAssignee = [...byAssignee.entries()].map(
    ([name, count]) => ({ name, count })
  );

  // Distribution by status (handy secondary breakdown).
  const distributionByStatus = [
    { name: 'Pending', count: pending },
    { name: 'Processing', count: processing },
    { name: 'Done', count: completed },
  ];

  return {
    summary: {
      total,
      completed,
      processing,
      pending,
      overdue,
      completionPercentage,
    },
    completedOverTime,
    distributionByAssignee,
    distributionByStatus,
  };
}

function dayKey(date) {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}
