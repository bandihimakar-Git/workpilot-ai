import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  HelpCircle,
  Search,
  ShieldAlert,
  Sparkles,
  UserX,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { isOwnerUnconfirmed } from '../../lib/dateUtils';
import { RISK_CATEGORY_LABELS } from '../../lib/priorityUtils';
import { RiskCard } from '../RiskCard';
import type { MeetingRisk, RiskCategory, RiskSource } from '../../types/workpilot';

interface AggregatedRisk {
  id: string;
  meetingId: string;
  meetingTitle: string;
  meetingDate: string;
  department: string;
  risk: MeetingRisk;
}

const SEVERITY_RANK: Record<'high' | 'medium' | 'low', number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function RiskCenterView() {
  const { workspace, openMeetingInHistory, setActiveSection } = useWorkspace();

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RiskCategory>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | RiskSource>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');

  const meetings = workspace?.meetings ?? [];
  const tasks = workspace?.tasks ?? [];

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const m of meetings) {
      if (m.department?.trim()) set.add(m.department.trim());
    }
    return Array.from(set).sort();
  }, [meetings]);

  const allRisks = useMemo<AggregatedRisk[]>(() => {
    const list: AggregatedRisk[] = [];
    for (const m of meetings) {
      (m.risks ?? []).forEach((risk, idx) => {
        if (!risk.description?.trim()) return;
        list.push({
          id: `${m.id}-risk-${idx}`,
          meetingId: m.id,
          meetingTitle: m.title,
          meetingDate: m.date,
          department: m.department || 'General',
          risk,
        });
      });
    }
    return list.sort((a, b) => SEVERITY_RANK[a.risk.severity] - SEVERITY_RANK[b.risk.severity]);
  }, [meetings]);

  const unresolvedQuestions = useMemo(() => {
    const items: Array<{ id: string; meetingId: string; meetingTitle: string; meetingDate: string; question: string }> = [];
    for (const m of meetings) {
      (m.unresolvedQuestions ?? []).forEach((q, idx) => {
        if (!q.trim()) return;
        items.push({
          id: `${m.id}-q-${idx}`,
          meetingId: m.id,
          meetingTitle: m.title,
          meetingDate: m.date,
          question: q.trim(),
        });
      });
    }
    return items;
  }, [meetings]);

  const unassignedOpenTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'completed' && isOwnerUnconfirmed(t.owner)),
    [tasks]
  );

  const filteredRisks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRisks.filter((entry) => {
      if (severityFilter !== 'all' && entry.risk.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && (entry.risk.category ?? 'other') !== categoryFilter) return false;
      if (sourceFilter !== 'all' && (entry.risk.source ?? 'explicit') !== sourceFilter) return false;
      if (departmentFilter !== 'all' && entry.department !== departmentFilter) return false;
      if (q) {
        const hay = `${entry.risk.description} ${entry.risk.evidence ?? ''} ${entry.risk.recommendedAction ?? ''} ${entry.meetingTitle} ${entry.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRisks, severityFilter, categoryFilter, sourceFilter, departmentFilter, search]);

  const highCount = allRisks.filter((r) => r.risk.severity === 'high').length;
  const mediumCount = allRisks.filter((r) => r.risk.severity === 'medium').length;
  const inferredCount = allRisks.filter((r) => r.risk.source === 'inferred').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Risk Center
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Consolidated project risks, supporting transcript evidence, recommended actions, and unresolved decisions across your saved meetings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('new-meeting')}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
        >
          Analyze New Meeting
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">High Severity Risks</span>
            <ShieldAlert className="h-4 w-4 text-rose-500" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{highCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {mediumCount} medium severity across {meetings.length} meetings
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">AI-Inferred Risks</span>
            <Sparkles className="h-4 w-4 text-violet-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{inferredCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {allRisks.length - inferredCount} explicitly stated in transcripts
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Unresolved Questions</span>
            <HelpCircle className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{unresolvedQuestions.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Open discussion points needing closure
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Unassigned Open Tasks</span>
            <UserX className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{unassignedOpenTasks.length}</p>
          <button
            type="button"
            onClick={() => setActiveSection('tasks')}
            className="mt-0.5 text-[11px] font-medium text-violet-600 hover:underline dark:text-violet-400"
          >
            Review in Task Manager →
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11182C]">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search risks, evidence, or meeting titles..."
            aria-label="Search identified risks"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
          />
        </div>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'all' | 'high' | 'medium' | 'low')}
          aria-label="Filter by severity"
          className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
        >
          <option value="all">All severities</option>
          <option value="high">High severity</option>
          <option value="medium">Medium severity</option>
          <option value="low">Low severity</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | RiskCategory)}
          aria-label="Filter by risk category"
          className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
        >
          <option value="all">All categories</option>
          {(Object.keys(RISK_CATEGORY_LABELS) as RiskCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {RISK_CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as 'all' | RiskSource)}
          aria-label="Filter by detection source"
          className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
        >
          <option value="all">All sources</option>
          <option value="explicit">Explicitly stated</option>
          <option value="inferred">AI-inferred</option>
        </select>

        {departments.length > 0 && (
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
          >
            <option value="all">All departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Risk List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Identified Risks ({filteredRisks.length})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Explicitly stated risks are separated from AI-inferred risks
          </span>
        </div>

        {filteredRisks.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#11182C]">
            <AlertTriangle className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
              {allRisks.length === 0 ? 'No risks recorded yet' : 'No risks match your current filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {allRisks.length === 0
                ? 'Analyze a meeting transcript to detect delays, blockers, missing owners, and resource risks.'
                : 'Try adjusting severity, category, or search filters.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {filteredRisks.map((entry) => (
              <RiskCard
                key={entry.id}
                risk={entry.risk}
                sourceMeetingTitle={entry.meetingTitle}
                sourceMeetingDate={entry.meetingDate}
                onOpenMeeting={() => openMeetingInHistory(entry.meetingId)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Unresolved Questions Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C] space-y-3">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Open Unresolved Questions ({unresolvedQuestions.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Questions raised during meetings that did not receive a confirmed decision.
            </p>
          </div>
        </div>

        {unresolvedQuestions.length === 0 ? (
          <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
            No unresolved questions recorded across your saved meetings.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {unresolvedQuestions.slice(0, 15).map((item) => (
              <li key={item.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">{item.question}</p>
                <button
                  type="button"
                  onClick={() => openMeetingInHistory(item.meetingId)}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
                >
                  <span className="max-w-[180px] truncate">{item.meetingTitle}</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
