import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { fetchAnalytics } from '../store/analyticsSlice.js';

const COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#64748b'];

export default function Dashboard() {
  const dispatch = useDispatch();
  const activeId = useSelector((s) => s.workspaces.activeId);
  const data = useSelector((s) => s.analytics.data);

  useEffect(() => {
    if (activeId) dispatch(fetchAnalytics(activeId));
  }, [activeId, dispatch]);

  if (!data) {
    return <p className="text-sm text-slate-400">Loading analytics…</p>;
  }

  const { summary, completedOverTime, distributionByAssignee } = data;

  return (
    <div className="space-y-6">
      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Total tasks" value={summary.total} />
        <Stat label="Completed" value={summary.completed} accent="text-green-600" />
        <Stat label="Pending" value={summary.pending} accent="text-slate-600" />
        <Stat label="Overdue" value={summary.overdue} accent="text-red-600" />
        <Stat
          label="Completion"
          value={`${summary.completionPercentage}%`}
          accent="text-blue-600"
        />
      </div>

      {/* Completion progress bar */}
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <div className="mb-1 flex justify-between text-xs text-slate-500">
          <span>Overall completion</span>
          <span>{summary.completionPercentage}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${summary.completionPercentage}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Line chart: tasks completed over time */}
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
            Tasks completed (last 14 days)
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={completedOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                tickFormatter={(d) => d.slice(5)}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#2563eb"
                strokeWidth={2}
                dot={{ r: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Pie chart: distribution by assignee */}
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
            Task distribution by assignee
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={distributionByAssignee}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={(e) => e.name}
              >
                {distributionByAssignee.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, accent = 'text-slate-800' }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${accent}`}>{value}</p>
    </div>
  );
}
