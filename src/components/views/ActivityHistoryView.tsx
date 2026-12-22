import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { ActivityCategory } from '../../types/workpilot';

const CATEGORIES: Array<{ id: 'all' | ActivityCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'meeting', label: 'Meetings' },
  { id: 'task', label: 'Tasks' },
  { id: 'email', label: 'Emails' },
  { id: 'report', label: 'Reports' },
  { id: 'assistant', label: 'AI Assistant' },
  { id: 'account', label: 'Account' },
];

export function ActivityHistoryView() {
  const { workspace } = useWorkspace();
  const [category, setCategory] = useState<'all' | ActivityCategory>('all');
  const [search, setSearch] = useState('');

  const logs = useMemo(() => {
    const items = workspace?.activityLogs ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return item.action.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q);
    });
  }, [workspace, category, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Activity History
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Audit trail of meetings, task updates, email drafts, reports, and account actions.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter activity..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              category === c.id
                ? 'bg-violet-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#11182C] dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#11182C]">
        {logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching activity records found.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {log.action}
                  </span>
                  <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
                  <span className="text-xs capitalize text-cyan-700 dark:text-cyan-400">
                    {log.category}
                  </span>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{log.detail}</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
