import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudCheck,
  Download,
  Eye,
  FilePlus2,
  FileText,
  History,
  Loader2,
  Mail,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { downloadMeetingAnalysisPdf, downloadMeetingAnalysisTxt } from '../../lib/exportUtils';
import { getPriorityLabel, PRIORITY_BADGE_CLASS } from '../../lib/priorityUtils';
import { MeetingScoreCard } from '../MeetingScoreCard';
import { RiskCard } from '../RiskCard';
import { MeetingHistorySkeleton } from '../Skeletons';
import type { MeetingRecord, TaskRecord } from '../../types/workpilot';

const HISTORY_PAGE_SIZE = 12;

type SortMode = 'newest' | 'oldest' | 'title' | 'actions';

function countNamedParticipants(participants: string[]): number {
  return participants.filter((p) => {
    const clean = p.trim().toLowerCase();
    return clean.length > 0 && clean !== 'not specified' && clean !== 'unknown';
  }).length;
}

function formatDateLabel(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean || clean.toLowerCase() === 'not specified') return 'Not Specified';
  return clean;
}

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Not Specified';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not Specified';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTaskStatsForMeeting(meeting: MeetingRecord, allTasks: TaskRecord[]) {
  const linkedTasks = allTasks.filter((t) => t.sourceMeetingId === meeting.id);
  const completedTasks = linkedTasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = linkedTasks.filter((t) => t.status === 'in_progress').length;
  const todoTasks = linkedTasks.filter((t) => t.status === 'todo').length;

  // Pending includes both open linked tasks and approved action items not yet converted
  const unconvertedApproved = meeting.actionItems.filter((item) => {
    if (!item.approved) return false;
    const alreadyLinked = linkedTasks.some(
      (t) =>
        t.sourceActionItemId === item.id ||
        (item.convertedTaskId && t.id === item.convertedTaskId)
    );
    return !alreadyLinked;
  }).length;

  const pendingTasks = todoTasks + inProgressTasks + unconvertedApproved;

  return {
    linkedTasks,
    completedTasks,
    pendingTasks,
    totalLinked: linkedTasks.length,
  };
}

export function MeetingHistoryView() {
  const {
    user,
    isDemoMode,
    workspace,
    meetingsLoading,
    meetingsHasMore,
    loadingMoreMeetings,
    loadMoreMeetings,
    meetingsError,
    retryWorkspaceSync,
    selectedMeetingId,
    setSelectedMeetingId,
    deleteMeeting,
    convertMeetingTasks,
    updateMeeting,
    openEmailGeneratorForMeeting,
    setActiveSection,
  } = useWorkspace();

  const detailRef = useRef<HTMLDivElement | null>(null);

  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [visibleCount, setVisibleCount] = useState(HISTORY_PAGE_SIZE);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingSummary, setEditingSummary] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);

  const allMeetings = workspace?.meetings ?? [];
  const allTasks = workspace?.tasks ?? [];

  // Pre-index tasks by sourceMeetingId once so card stats run in O(1) instead of O(M*T)
  const tasksByMeetingId = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const t of allTasks) {
      if (!t.sourceMeetingId) continue;
      const bucket = map.get(t.sourceMeetingId);
      if (bucket) {
        bucket.push(t);
      } else {
        map.set(t.sourceMeetingId, [t]);
      }
    }
    return map;
  }, [allTasks]);

  useEffect(() => {
    setVisibleCount(HISTORY_PAGE_SIZE);
  }, [search, sortMode]);

  const meetings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? allMeetings.filter(
          (m) =>
            m.title.toLowerCase().includes(q) ||
            m.department.toLowerCase().includes(q) ||
            m.summary.toLowerCase().includes(q) ||
            m.date.toLowerCase().includes(q) ||
            m.rawTranscript.toLowerCase().includes(q) ||
            m.participants.some((p) => p.toLowerCase().includes(q)) ||
            m.topics.some((t) => t.toLowerCase().includes(q)) ||
            m.decisions.some((d) => d.toLowerCase().includes(q))
        )
      : allMeetings;

    return [...filtered].sort((a, b) => {
      switch (sortMode) {
        case 'oldest':
          return a.createdAt.localeCompare(b.createdAt);
        case 'title':
          return a.title.localeCompare(b.title);
        case 'actions':
          return b.actionItems.length - a.actionItems.length;
        case 'newest':
        default:
          return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [allMeetings, search, sortMode]);

  const selected = useMemo(() => {
    if (!meetings.length) return null;
    if (selectedMeetingId) {
      return meetings.find((m) => m.id === selectedMeetingId) || meetings[0];
    }
    return meetings[0];
  }, [meetings, selectedMeetingId]);

  useEffect(() => {
    setEditingSummary(null);
    setConfirmDeleteId(null);
    setShowTranscript(false);
  }, [selected?.id]);

  const handleSelectMeeting = (id: string) => {
    setSelectedMeetingId(id);
    setFeedback(null);
    setError(null);
    setConfirmDeleteId(null);
    if (window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const handleConvert = async (meetingId: string) => {
    setFeedback(null);
    setError(null);
    try {
      const res = await convertMeetingTasks(meetingId);
      setFeedback(
        res.createdCount > 0
          ? `Converted ${res.createdCount} action item(s) to Task Manager (${res.skippedDuplicates} already converted).`
          : `All approved action items (${res.skippedDuplicates}) are already on your task board—no duplicates created.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert tasks.');
    }
  };

  const handleSaveSummaryEdit = async () => {
    if (!selected || editingSummary === null) return;
    setFeedback(null);
    setError(null);
    try {
      await updateMeeting(selected.id, { summary: editingSummary.trim() || 'Not Specified' });
      setEditingSummary(null);
      setFeedback(
        isDemoMode
          ? 'Meeting summary updated in Demo Sandbox.'
          : 'Meeting summary updated in Cloud Firestore.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update meeting summary.');
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setFeedback(null);
    setError(null);
    setDeletingId(id);
    try {
      await deleteMeeting(id);
      if (selectedMeetingId === id) setSelectedMeetingId(null);
      setConfirmDeleteId(null);
      setFeedback(
        isDemoMode
          ? 'Meeting deleted from Demo Sandbox.'
          : 'Meeting permanently deleted from Cloud Firestore.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete meeting.');
    } finally {
      setDeletingId(null);
    }
  };

  if (!isDemoMode && meetingsLoading && allMeetings.length === 0) {
    return <MeetingHistorySkeleton />;
  }

  if (!isDemoMode && meetingsError && allMeetings.length === 0) {
    return (
      <div className="rounded-xl border border-red-300 bg-red-50 p-8 text-center dark:border-red-900/60 dark:bg-red-950/30">
        <h2 className="text-lg font-semibold text-red-900 dark:text-red-200">
          Unable to load Meeting History
        </h2>
        <p className="mt-2 text-xs text-red-800 dark:text-red-300 max-w-lg mx-auto">
          {meetingsError}
        </p>
        <button
          type="button"
          onClick={retryWorkspaceSync}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Retry Loading Meetings
        </button>
      </div>
    );
  }

  if (allMeetings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-[#11182C]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-violet-600/15 text-violet-600 dark:text-violet-400">
          <History className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
          No saved meetings yet
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          {isDemoMode
            ? 'Analyze a sample meeting to see how structured summaries, decisions, risks, and action items appear here.'
            : 'Analyze your first meeting transcript to automatically save it to Cloud Firestore and access it anytime.'}
        </p>
        <button
          type="button"
          onClick={() => setActiveSection('new-meeting')}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Start New Meeting
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + Search & Sort Controls */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Meeting History
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {allMeetings.length} {allMeetings.length === 1 ? 'meeting' : 'meetings'}{' '}
            {isDemoMode ? 'in isolated Demo Sandbox' : 'synced in real time from Cloud Firestore'}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, participants, transcript..."
              aria-label="Search saved meetings"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
            />
          </div>

          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="Sort meetings"
            className="min-h-[42px] w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="title">Sort: Title (A–Z)</option>
            <option value="actions">Sort: Most Action Items</option>
          </select>
        </div>
      </div>

      {/* Inline Sync Warning if listener errored after initial load */}
      {!isDemoMode && meetingsError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{meetingsError}</span>
          <button
            type="button"
            onClick={retryWorkspaceSync}
            className="font-semibold underline hover:no-underline whitespace-nowrap"
          >
            Retry Sync
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-cyan-300 bg-cyan-50 px-4 py-2.5 text-xs font-medium text-cyan-900 dark:border-cyan-900/60 dark:bg-cyan-950/30 dark:text-cyan-200"
        >
          {feedback}
        </div>
      )}

      {meetings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#11182C]">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No meetings match "{search}".
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="mt-3 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
          >
            Clear search filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Meeting Cards Master List */}
          <div className="min-w-0 space-y-3 lg:col-span-5 xl:col-span-4">
            {meetings.slice(0, visibleCount).map((m) => {
              const isSelected = selected?.id === m.id;
              const participantCount = countNamedParticipants(m.participants);
              const { completedTasks, pendingTasks } = getTaskStatsForMeeting(
                m,
                tasksByMeetingId.get(m.id) ?? []
              );
              const isConfirmingDelete = confirmDeleteId === m.id;

              return (
                <div
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectMeeting(m.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectMeeting(m.id);
                    }
                  }}
                  className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-violet-500 bg-violet-50/70 dark:border-violet-500 dark:bg-violet-950/25'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#11182C] dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                      {m.title}
                    </h3>
                    {!isDemoMode ? (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                        title="Saved to Cloud Firestore"
                      >
                        <CloudCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cloud saved</span>
                      </span>
                    ) : (
                      <span className="shrink-0 text-[11px] font-medium text-cyan-700 dark:text-cyan-400">
                        Demo sample
                      </span>
                    )}
                  </div>

                  {/* Date & Department */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-mono">{formatDateLabel(m.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.department || 'Not Specified'}</span>
                  </div>

                  {/* Clean Metadata Row */}
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-3 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300 tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>
                        {participantCount > 0
                          ? `${participantCount} ${participantCount === 1 ? 'participant' : 'participants'}`
                          : 'Participants: Not Specified'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        {m.actionItems.length}
                      </span>{' '}
                      {m.actionItems.length === 1 ? 'action item' : 'action items'}
                    </div>
                    <div>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {completedTasks}
                      </span>{' '}
                      completed
                    </div>
                    <div className="text-right">
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        {pendingTasks}
                      </span>{' '}
                      pending
                    </div>
                    <div className="col-span-2 flex items-center justify-between border-t border-slate-200/60 pt-2 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Intelligence Score</span>
                      {m.intelligenceScore ? (
                        <span className="font-semibold text-violet-600 dark:text-violet-300 tabular-nums">
                          {m.intelligenceScore.total}/100 (AI est.)
                        </span>
                      ) : (
                        <span className="text-slate-400">Not scored</span>
                      )}
                    </div>
                  </div>

                  {/* Explicit Card Action Buttons */}
                  <div
                    className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectMeeting(m.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-violet-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      View Meeting
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadMeetingAnalysisPdf(m)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download Report
                    </button>

                    {!isConfirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(m.id)}
                        aria-label={`Delete ${m.title}`}
                        className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-red-800 dark:hover:text-red-400 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    ) : (
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === m.id}
                          onClick={() => void handleConfirmDelete(m.id)}
                          className="rounded-md bg-red-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-60 whitespace-nowrap"
                        >
                          {deletingId === m.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {(visibleCount < meetings.length || (!isDemoMode && meetingsHasMore)) && (
              <div className="flex flex-col gap-2 pt-1">
                {visibleCount < meetings.length && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + HISTORY_PAGE_SIZE)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                  >
                    Show More Meetings ({meetings.length - visibleCount} remaining)
                  </button>
                )}
                {!isDemoMode && meetingsHasMore && visibleCount >= meetings.length && (
                  <button
                    type="button"
                    disabled={loadingMoreMeetings}
                    onClick={loadMoreMeetings}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-violet-400/50 bg-violet-500/10 px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-500/20 disabled:opacity-60 dark:text-violet-300 transition-colors"
                  >
                    {loadingMoreMeetings && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>
                      {loadingMoreMeetings ? 'Loading older meetings...' : 'Load Older Meetings from Cloud'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Complete Meeting Detail Panel */}
          {selected && (
            <div
              ref={detailRef}
              className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-7 xl:col-span-8 space-y-6"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800 xl:flex-row xl:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words">
                      {selected.title}
                    </h3>
                  </div>

                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-mono">{formatDateLabel(selected.date)}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>Department: {selected.department || 'Not Specified'}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>
                      Participants:{' '}
                      {selected.participants.length
                        ? selected.participants.join(', ')
                        : 'Not Specified'}
                    </span>
                  </p>

                  {/* Stored Record Metadata */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-mono">ID: {selected.id}</span>
                    <span>Created: {formatTimestamp(selected.createdAt)}</span>
                    <span>Updated: {formatTimestamp(selected.updatedAt)}</span>
                    {!isDemoMode && user?.id && (
                      <span className="font-mono truncate max-w-[200px]" title={user.id}>
                        Owner: {user.id.slice(0, 10)}…
                      </span>
                    )}
                    {!isDemoMode ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                        <CloudCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Saved to cloud
                      </span>
                    ) : (
                      <span className="font-medium text-cyan-700 dark:text-cyan-400">
                        Demo Sandbox Record
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadMeetingAnalysisPdf(selected)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMeetingAnalysisTxt(selected)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConvert(selected.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Convert Tasks
                  </button>
                  <button
                    type="button"
                    onClick={() => openEmailGeneratorForMeeting(selected.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    Generate Follow-up Email
                  </button>

                  {confirmDeleteId !== selected.id ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selected.id)}
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-300 text-slate-500 hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:text-slate-400"
                      aria-label="Delete meeting"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2 py-1 dark:border-red-900/60 dark:bg-red-950/30">
                      <span className="text-[11px] font-medium text-red-700 dark:text-red-300">
                        Delete?
                      </span>
                      <button
                        type="button"
                        disabled={deletingId === selected.id}
                        onClick={() => void handleConfirmDelete(selected.id)}
                        className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                      >
                        {deletingId === selected.id ? '...' : 'Yes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300"
                      >
                        No
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Meeting Intelligence Score (5x20 rubric) */}
              <MeetingScoreCard score={selected.intelligenceScore} isDemo={isDemoMode} />

              {/* Executive Summary */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Executive Summary
                  </h4>
                  {editingSummary === null ? (
                    <button
                      type="button"
                      onClick={() => setEditingSummary(selected.summary)}
                      className="text-xs font-semibold text-violet-600 dark:text-violet-400"
                    >
                      Edit Summary
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveSummaryEdit()}
                        className="text-xs font-semibold text-cyan-600 dark:text-cyan-400"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSummary(null)}
                        className="text-xs text-slate-500"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                {editingSummary === null ? (
                  <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A]">
                    {!selected.summary ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400">Not Specified</p>
                    ) : (
                      <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                        {selected.summary
                          .split(/\n{2,}/)
                          .map((block) => block.trim())
                          .filter(Boolean)
                          .map((block, idx) => {
                            const colonLineMatch = block.match(/^([A-Za-z0-9 &/-]{3,45}:)\s*([\s\S]*)$/);
                            if (colonLineMatch) {
                              return (
                                <div key={idx}>
                                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                    {colonLineMatch[1].replace(/:$/, '')}
                                  </p>
                                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                                    {colonLineMatch[2].trim()}
                                  </p>
                                </div>
                              );
                            }
                            return (
                              <p key={idx} className="whitespace-pre-line">
                                {block}
                              </p>
                            );
                          })}
                      </div>
                    )}
                  </div>
                ) : (
                  <textarea
                    rows={7}
                    maxLength={4000}
                    value={editingSummary}
                    onChange={(e) => setEditingSummary(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                  />
                )}
              </div>

              {/* Key Discussion Points & Follow-Ups */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Key Discussion Points ({selected.topics.length})
                  </h4>
                  {selected.topics.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">Not Specified</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {selected.topics.map((topic, i) => (
                        <li
                          key={i}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-[#090D1A]"
                        >
                          {topic}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Suggested Follow-Up Actions ({selected.followUpActions.length})
                  </h4>
                  {selected.followUpActions.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">Not Specified</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {selected.followUpActions.map((act, i) => (
                        <li
                          key={i}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-[#090D1A]"
                        >
                          {act}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Decisions & AI Risk Detector */}
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Decisions Taken ({selected.decisions.length})
                  </h4>
                  {selected.decisions.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">Not Specified</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {selected.decisions.map((d, i) => (
                        <li
                          key={i}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-[#090D1A]"
                        >
                          {d}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    AI Risk Detector ({selected.risks.length})
                  </h4>
                  {selected.risks.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">No project risks detected in this meeting.</p>
                  ) : (
                    <div className="mt-2 space-y-3">
                      {selected.risks.map((r, i) => (
                        <RiskCard key={`risk-${i}`} risk={r} />
                      ))}
                    </div>
                  )}
                </div>

                {selected.unresolvedQuestions.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Unresolved Questions ({selected.unresolvedQuestions.length})
                    </h4>
                    <div className="mt-2 space-y-2">
                      {selected.unresolvedQuestions.map((q, i) => (
                        <div
                          key={`q-${i}`}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-300"
                        >
                          {q}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Items & Live Task Completion Table */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Action Items &amp; Task Completion Status ({selected.actionItems.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setActiveSection('tasks')}
                    className="text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
                  >
                    Open Task Manager
                  </button>
                </div>
                {selected.actionItems.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">Not Specified</p>
                ) : (
                  <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-300">
                        <tr>
                          <th className="w-10 px-3 py-2.5 font-semibold tabular-nums">#</th>
                          <th className="px-3 py-2.5 font-semibold">Action Item / Responsibility</th>
                          <th className="w-36 px-3 py-2.5 font-semibold">Assigned To</th>
                          <th className="w-32 px-3 py-2.5 font-semibold">Deadline</th>
                          <th className="w-24 px-3 py-2.5 font-semibold">Priority</th>
                          <th className="w-36 px-3 py-2.5 text-right font-semibold">Task Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-[#11182C]">
                        {selected.actionItems.map((item, idx) => {
                          const linkedTask = allTasks.find(
                            (t) =>
                              (item.convertedTaskId && t.id === item.convertedTaskId) ||
                              (t.sourceMeetingId === selected.id && t.sourceActionItemId === item.id)
                          );

                          return (
                            <tr
                              key={item.id}
                              className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                            >
                              <td className="px-3 py-2.5 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                                <div>{item.title}</div>
                                {item.priorityReason && (
                                  <div className="mt-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                    {item.priorityReason}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                                {item.owner || 'Not Specified'}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                                {item.deadline || 'Not Specified'}
                              </td>
                              <td className="px-3 py-2.5 font-medium whitespace-nowrap">
                                <span
                                  className={`inline-block rounded border px-2 py-0.5 text-[11px] ${PRIORITY_BADGE_CLASS[item.priority]}`}
                                >
                                  {getPriorityLabel(item.priority)}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right whitespace-nowrap font-medium">
                                {linkedTask ? (
                                  linkedTask.status === 'completed' ? (
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                      Completed
                                    </span>
                                  ) : linkedTask.status === 'in_progress' ? (
                                    <span className="text-violet-600 dark:text-violet-400">
                                      In Progress
                                    </span>
                                  ) : (
                                    <span className="text-cyan-700 dark:text-cyan-400">
                                      To Do
                                    </span>
                                  )
                                ) : item.approved ? (
                                  <span className="text-amber-600 dark:text-amber-400">
                                    Not Converted
                                  </span>
                                ) : (
                                  <span className="text-slate-500 dark:text-slate-400">
                                    Excluded
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Original Meeting Transcript */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowTranscript((prev) => !prev)}
                  className="flex w-full items-center justify-between text-left"
                >
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Original Meeting Transcript ({selected.rawTranscript.length.toLocaleString()} chars)
                  </span>
                  {showTranscript ? (
                    <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  )}
                </button>
                {showTranscript && (
                  <pre className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-300">
                    {selected.rawTranscript || 'Not Specified'}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
