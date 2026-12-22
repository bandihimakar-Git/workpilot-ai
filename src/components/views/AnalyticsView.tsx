import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  Gauge,
  ListChecks,
  ShieldAlert,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getDeadlineUrgency } from '../../lib/dateUtils';
import { getPriorityLabel } from '../../lib/priorityUtils';
import type { MeetingRecord, TaskPriority, TaskRecord } from '../../types/workpilot';

type DateRangeFilter = 'all' | '7d' | '30d' | '90d';

function getMeetingTimestamp(m: MeetingRecord): number {
  const created = Date.parse(m.createdAt);
  if (!Number.isNaN(created)) return created;
  const dt = Date.parse(m.date);
  return Number.isNaN(dt) ? 0 : dt;
}

function getTaskTimestamp(t: TaskRecord): number {
  const created = Date.parse(t.createdAt);
  return Number.isNaN(created) ? 0 : created;
}

function getWeekStartLabel(ts: number): { key: string; label: string } {
  const d = new Date(ts);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.getFullYear(), d.getMonth(), diff);
  const key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(
    monday.getDate()
  ).padStart(2, '0')}`;
  const label = monday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return { key, label };
}

const CHART_COLORS = {
  violet: '#7C3AED',
  cyan: '#06B6D4',
  emerald: '#10B981',
  amber: '#F59E0B',
  rose: '#F43F5E',
  slate: '#64748B',
};

export function AnalyticsView() {
  const { workspace, setActiveSection } = useWorkspace();
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');

  const allMeetings = workspace?.meetings ?? [];
  const allTasks = workspace?.tasks ?? [];

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const m of allMeetings) {
      if (m.department?.trim()) set.add(m.department.trim());
    }
    return Array.from(set).sort();
  }, [allMeetings]);

  const cutoffMs = useMemo(() => {
    if (dateRange === 'all') return 0;
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
    return Date.now() - days * 86_400_000;
  }, [dateRange]);

  const filteredMeetings = useMemo(() => {
    return allMeetings.filter((m) => {
      if (departmentFilter !== 'all' && (m.department || 'General') !== departmentFilter) return false;
      if (cutoffMs > 0 && getMeetingTimestamp(m) < cutoffMs) return false;
      return true;
    });
  }, [allMeetings, departmentFilter, cutoffMs]);

  const meetingDeptById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of allMeetings) {
      map.set(m.id, m.department || 'General');
    }
    return map;
  }, [allMeetings]);

  const filteredTasks = useMemo(() => {
    return allTasks.filter((t) => {
      if (departmentFilter !== 'all') {
        const taskDept = t.sourceMeetingId ? meetingDeptById.get(t.sourceMeetingId) : undefined;
        if (taskDept !== departmentFilter) return false;
      }
      if (cutoffMs > 0 && getTaskTimestamp(t) < cutoffMs) return false;
      return true;
    });
  }, [allTasks, departmentFilter, cutoffMs, meetingDeptById]);

  const metrics = useMemo(() => {
    const totalMeetings = filteredMeetings.length;
    const totalTasks = filteredTasks.length;
    const completedTasks = filteredTasks.filter((t) => t.status === 'completed').length;
    const pendingTasks = totalTasks - completedTasks;
    const completionPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    let overdueTasks = 0;
    let upcomingDeadlines = 0;
    for (const t of filteredTasks) {
      const u = getDeadlineUrgency(t.deadline, t.status);
      if (u.state === 'overdue') overdueTasks += 1;
      else if (u.state === 'due_today' || u.state === 'due_soon' || u.state === 'upcoming') {
        upcomingDeadlines += 1;
      }
    }

    let identifiedRisks = 0;
    let highRisks = 0;
    let mediumRisks = 0;
    let lowRisks = 0;
    for (const m of filteredMeetings) {
      for (const r of m.risks ?? []) {
        if (!r.description?.trim()) continue;
        identifiedRisks += 1;
        if (r.severity === 'high') highRisks += 1;
        else if (r.severity === 'medium') mediumRisks += 1;
        else lowRisks += 1;
      }
    }

    const scoredMeetings = filteredMeetings.filter(
      (m) => m.intelligenceScore && typeof m.intelligenceScore.total === 'number'
    );
    const avgScore =
      scoredMeetings.length > 0
        ? Math.round(
            scoredMeetings.reduce((acc, m) => acc + (m.intelligenceScore?.total ?? 0), 0) /
              scoredMeetings.length
          )
        : null;

    return {
      totalMeetings,
      totalTasks,
      completedTasks,
      pendingTasks,
      completionPct,
      overdueTasks,
      upcomingDeadlines,
      identifiedRisks,
      highRisks,
      mediumRisks,
      lowRisks,
      scoredCount: scoredMeetings.length,
      avgScore,
    };
  }, [filteredMeetings, filteredTasks]);

  const weeklyActivity = useMemo(() => {
    const map = new Map<string, { key: string; week: string; meetings: number; actionItems: number }>();
    for (const m of filteredMeetings) {
      const ts = getMeetingTimestamp(m);
      if (!ts) continue;
      const { key, label } = getWeekStartLabel(ts);
      const existing = map.get(key) ?? { key, week: label, meetings: 0, actionItems: 0 };
      existing.meetings += 1;
      existing.actionItems += (m.actionItems ?? []).length;
      map.set(key, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-8);
  }, [filteredMeetings]);

  const taskStatusData = useMemo(
    () => [
      {
        name: 'To Do',
        value: filteredTasks.filter((t) => t.status === 'todo').length,
        color: CHART_COLORS.violet,
      },
      {
        name: 'In Progress',
        value: filteredTasks.filter((t) => t.status === 'in_progress').length,
        color: CHART_COLORS.cyan,
      },
      {
        name: 'Completed',
        value: filteredTasks.filter((t) => t.status === 'completed').length,
        color: CHART_COLORS.emerald,
      },
    ],
    [filteredTasks]
  );

  const priorityData = useMemo(() => {
    const order: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];
    const colors: Record<TaskPriority, string> = {
      urgent: CHART_COLORS.rose,
      high: CHART_COLORS.amber,
      medium: CHART_COLORS.cyan,
      low: CHART_COLORS.slate,
    };
    return order.map((p) => ({
      name: getPriorityLabel(p),
      count: filteredTasks.filter((t) => t.priority === p).length,
      color: colors[p],
    }));
  }, [filteredTasks]);

  const riskSeverityData = useMemo(
    () => [
      { name: 'High', value: metrics.highRisks, color: CHART_COLORS.rose },
      { name: 'Medium', value: metrics.mediumRisks, color: CHART_COLORS.amber },
      { name: 'Low', value: metrics.lowRisks, color: CHART_COLORS.emerald },
    ],
    [metrics.highRisks, metrics.mediumRisks, metrics.lowRisks]
  );

  const hasData = filteredMeetings.length > 0 || filteredTasks.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Business Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live productivity, task completion, deadline risk, and meeting quality metrics calculated directly from your saved workspace records.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
            aria-label="Filter analytics by date range"
            className="min-h-[40px] w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-100"
          >
            <option value="all">All time</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter analytics by department"
            className="min-h-[40px] w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-100"
          >
            <option value="all">All departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Meetings</span>
            <BarChart3 className="h-4 w-4 text-violet-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {metrics.totalMeetings}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Saved records matching current filters
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Task Completion</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {metrics.completionPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.completedTasks} completed · {metrics.pendingTasks} pending
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue &amp; Upcoming</span>
            <CalendarClock className="h-4 w-4 text-rose-500" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {metrics.overdueTasks}
            <span className="ml-2 text-sm font-medium text-slate-500 dark:text-slate-400">overdue</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.upcomingDeadlines} upcoming scheduled deadline{metrics.upcomingDeadlines === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Avg Intelligence Score
            </span>
            <Gauge className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {metrics.avgScore !== null ? `${metrics.avgScore} / 100` : 'Not scored'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.scoredCount > 0
              ? `AI-estimated average (${metrics.scoredCount} of ${metrics.totalMeetings} meetings scored)`
              : 'Analyze new meetings to calculate AI-estimated clarity scores'}
          </p>
        </div>
      </div>

      {/* Secondary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#11182C]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Completed Tasks</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {metrics.completedTasks}
            </p>
          </div>
          <ListChecks className="h-5 w-5 text-emerald-500" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#11182C]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Pending Tasks</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
              {metrics.pendingTasks}
            </p>
          </div>
          <Clock className="h-5 w-5 text-cyan-500" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#11182C]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Identified Risks</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {metrics.identifiedRisks}
            </p>
          </div>
          <ShieldAlert className="h-5 w-5 text-rose-500" aria-hidden="true" />
        </div>
      </div>

      {!hasData ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-[#11182C]">
          <AlertTriangle className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            No workspace data for the selected filters
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Save a meeting analysis or create a task to populate live charts.
          </p>
          <button
            type="button"
            onClick={() => setActiveSection('new-meeting')}
            className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
          >
            Start New Meeting
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-2">
          {/* Weekly Meeting Activity */}
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#11182C]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Weekly Meeting Activity
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Meetings analyzed and action items extracted by week
            </p>
            <div className="mt-4 h-64">
              {weeklyActivity.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No dated meetings in this range.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyActivity} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="meetings" name="Meetings" fill={CHART_COLORS.violet} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="actionItems" name="Action Items" fill={CHART_COLORS.cyan} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Task Status Breakdown */}
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#11182C]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Task Status Distribution
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Current progress across all matching workspace tasks
            </p>
            <div className="mt-4 h-64">
              {metrics.totalTasks === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No tasks match current filters.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={taskStatusData.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={3}
                    >
                      {taskStatusData
                        .filter((d) => d.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Priority Breakdown */}
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#11182C]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Tasks by Priority Level
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Distribution of Critical, High, Medium, and Low priority action items
            </p>
            <div className="mt-4 h-64">
              {metrics.totalTasks === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No tasks match current filters.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priorityData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                    />
                    <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]}>
                      {priorityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Risk Severity Breakdown */}
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#11182C]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Identified Risk Severity
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Breakdown of detected risks across matching meetings
            </p>
            <div className="mt-4 h-64">
              {metrics.identifiedRisks === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No risks detected in matching meetings.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={riskSeverityData.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={3}
                    >
                      {riskSeverityData
                        .filter((d) => d.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
