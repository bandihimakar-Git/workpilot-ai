import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FilePlus2,
  KanbanSquare,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getDeadlineUrgency, isOwnerUnconfirmed } from '../../lib/dateUtils';

export function DashboardView() {
  const { workspace, setActiveSection, updateTask, openMeetingInHistory } = useWorkspace();
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const meetings = workspace?.meetings ?? [];
    const tasks = workspace?.tasks ?? [];
    const emailDrafts = workspace?.emailDrafts ?? [];
    const reports = workspace?.reports ?? [];

    const todoCount = tasks.filter((t) => t.status === 'todo').length;
    const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
    const completedCount = tasks.filter((t) => t.status === 'completed').length;
    const pendingCount = todoCount + inProgressCount;
    const completionRate = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

    const priorityCounts = {
      urgent: tasks.filter((t) => t.priority === 'urgent').length,
      high: tasks.filter((t) => t.priority === 'high').length,
      medium: tasks.filter((t) => t.priority === 'medium').length,
      low: tasks.filter((t) => t.priority === 'low').length,
    };

    const openWithUrgency = tasks
      .filter((t) => t.status !== 'completed')
      .map((task) => ({
        task,
        urgency: getDeadlineUrgency(task.deadline, task.status),
      }))
      .sort((a, b) => a.urgency.sortKey - b.urgency.sortKey);

    const overdueReminders = openWithUrgency.filter((item) => item.urgency.state === 'overdue');
    const dueSoonReminders = openWithUrgency.filter(
      (item) => item.urgency.state === 'due_today' || item.urgency.state === 'due_soon'
    );

    const upcomingDeadlines = openWithUrgency.slice(0, 6);

    return {
      meetingsCount: meetings.length,
      totalTasks: tasks.length,
      pendingCount,
      todoCount,
      inProgressCount,
      completedCount,
      overdueCount: overdueReminders.length,
      dueSoonCount: dueSoonReminders.length,
      emailDraftsCount: emailDrafts.length,
      reportsCount: reports.length,
      completionRate,
      priorityCounts,
      overdueReminders,
      dueSoonReminders,
      upcomingDeadlines,
      recentActivity: (workspace?.activityLogs ?? []).slice(0, 7),
    };
  }, [workspace]);

  const handleMarkCompleteFromDashboard = async (taskId: string) => {
    setUpdatingTaskId(taskId);
    setActionError(null);
    try {
      await updateTask(taskId, { status: 'completed' });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to mark task complete.');
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const maxPriority = Math.max(
    1,
    stats.priorityCounts.urgent,
    stats.priorityCounts.high,
    stats.priorityCounts.medium,
    stats.priorityCounts.low
  );

  const kpis = [
    { label: 'Meetings Analyzed', value: stats.meetingsCount, sub: 'Saved transcripts' },
    { label: 'Total Tasks', value: stats.totalTasks, sub: `${stats.completionRate}% completion rate` },
    {
      label: 'Pending Tasks',
      value: stats.pendingCount,
      sub:
        stats.overdueCount > 0
          ? `${stats.overdueCount} overdue · ${stats.inProgressCount} active`
          : `${stats.inProgressCount} in progress`,
    },
    { label: 'Completed Tasks', value: stats.completedCount, sub: 'Verified done' },
    { label: 'Email Drafts', value: stats.emailDraftsCount, sub: 'Ready for review' },
    { label: 'Reports', value: stats.reportsCount, sub: 'Exportable summaries' },
  ];

  const activeReminders = [...stats.overdueReminders, ...stats.dueSoonReminders].slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header Action Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Operations Overview
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live workspace metrics computed directly from your saved meetings, tasks, drafts, and reports.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setActiveSection('new-meeting')}
            className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            Analyze New Meeting
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('tasks')}
            className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <KanbanSquare className="h-4 w-4" aria-hidden="true" />
            Open Task Board
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {actionError}
        </div>
      )}

      {/* Real KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-[#11182C]"
          >
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">{kpi.label}</p>
            <p className="mt-2 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {kpi.value}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Overdue & Upcoming Deadline Reminders */}
      {activeReminders.length > 0 && (
        <div className="rounded-xl border border-amber-300/80 bg-white p-4 sm:p-5 dark:border-amber-900/50 dark:bg-[#11182C]">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              {stats.overdueCount > 0 ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              ) : (
                <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              )}
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Deadline Reminders &amp; Overdue Alerts
              </h3>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {stats.overdueCount > 0 ? `${stats.overdueCount} overdue` : ''}
                {stats.overdueCount > 0 && stats.dueSoonCount > 0 ? ' · ' : ''}
                {stats.dueSoonCount > 0 ? `${stats.dueSoonCount} due within 3 days` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-500 dark:text-violet-400 whitespace-nowrap"
            >
              Manage in Task Board
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {activeReminders.map(({ task, urgency }) => {
              const isOverdue = urgency.state === 'overdue';
              const unconfirmed = isOwnerUnconfirmed(task.owner);
              return (
                <div
                  key={task.id}
                  className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{task.title}</p>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {urgency.label} ({task.deadline})
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className={unconfirmed ? 'font-semibold text-amber-600 dark:text-amber-400' : ''}>
                        Owner: {task.owner}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">Priority: {task.priority}</span>
                      {task.sourceMeetingId && task.sourceMeetingTitle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => openMeetingInHistory(task.sourceMeetingId!)}
                            className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            From: {task.sourceMeetingTitle}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={updatingTaskId === task.id}
                    onClick={() => void handleMarkCompleteFromDashboard(task.id)}
                    className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:self-center whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    {updatingTaskId === task.id ? 'Updating...' : 'Mark Complete'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Productivity & Breakdown Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Task Execution Pipeline Chart */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Task Execution Breakdown
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Distribution across workflow columns and urgency levels
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-cyan-700 dark:text-cyan-400">
              {stats.completionRate}% Complete
            </span>
          </div>

          {stats.totalTasks === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No tasks tracked yet</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Analyze a meeting transcript or create tasks directly to populate execution charts.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {/* Stacked Execution Progress Bar */}
              <div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    style={{ width: `${(stats.completedCount / stats.totalTasks) * 100}%` }}
                    className="bg-cyan-500 transition-all"
                    title={`Completed: ${stats.completedCount}`}
                  />
                  <div
                    style={{ width: `${(stats.inProgressCount / stats.totalTasks) * 100}%` }}
                    className="bg-violet-500 transition-all"
                    title={`In Progress: ${stats.inProgressCount}`}
                  />
                  <div
                    style={{ width: `${(stats.todoCount / stats.totalTasks) * 100}%` }}
                    className="bg-slate-400 dark:bg-slate-600 transition-all"
                    title={`To Do: ${stats.todoCount}`}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>Completed: <strong className="font-mono">{stats.completedCount}</strong></span>
                  <span>In Progress: <strong className="font-mono">{stats.inProgressCount}</strong></span>
                  <span>To Do: <strong className="font-mono">{stats.todoCount}</strong></span>
                  <span>
                    Overdue:{' '}
                    <strong
                      className={`font-mono ${
                        stats.overdueCount > 0 ? 'text-rose-600 dark:text-rose-400' : ''
                      }`}
                    >
                      {stats.overdueCount}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Priority Distribution Chart */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-3">
                  Tasks by Priority
                </p>
                <div className="space-y-3">
                  {(
                    [
                      { key: 'urgent', label: 'Urgent', count: stats.priorityCounts.urgent, barClass: 'bg-rose-500' },
                      { key: 'high', label: 'High', count: stats.priorityCounts.high, barClass: 'bg-amber-500' },
                      { key: 'medium', label: 'Medium', count: stats.priorityCounts.medium, barClass: 'bg-violet-500' },
                      { key: 'low', label: 'Low', count: stats.priorityCounts.low, barClass: 'bg-cyan-500' },
                    ] as const
                  ).map((row) => (
                    <div key={row.key} className="flex items-center gap-3 text-xs">
                      <span className="w-16 font-medium text-slate-600 dark:text-slate-300">{row.label}</span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${row.barClass}`}
                          style={{ width: `${Math.round((row.count / maxPriority) * 100)}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Upcoming Deadlines */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Deadlines
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-500 dark:text-violet-400"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {stats.upcomingDeadlines.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No open deadlines</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Open tasks with upcoming target dates will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {stats.upcomingDeadlines.map(({ task, urgency }) => (
                <div key={task.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-slate-900 dark:text-white line-clamp-1">
                      {task.title}
                    </p>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="block font-mono text-xs text-slate-600 dark:text-slate-300">
                        {task.deadline}
                      </span>
                      {(urgency.state === 'overdue' ||
                        urgency.state === 'due_today' ||
                        urgency.state === 'due_soon') && (
                        <span
                          className={`block text-[11px] font-semibold ${
                            urgency.state === 'overdue'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {urgency.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{task.owner}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{task.priority}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{task.status.replace('_', ' ')}</span>
                    {task.sourceMeetingTitle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[160px]">{task.sourceMeetingTitle}</span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#11182C]">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Recent Workspace Activity
          </h3>
          <button
            type="button"
            onClick={() => setActiveSection('activity')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-500 dark:text-violet-400"
          >
            Full History
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {stats.recentActivity.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No workspace actions logged yet. Start by analyzing a meeting transcript or creating a task.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {stats.recentActivity.map((act) => (
              <div key={act.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="text-sm font-medium text-slate-900 dark:text-white">{act.action}</span>
                  <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-600 dark:text-slate-300">{act.detail}</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  <span>{new Date(act.timestamp).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
