import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  KanbanSquare,
  List,
  ListTodo,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getDeadlineUrgency, isOwnerUnconfirmed } from '../../lib/dateUtils';
import { downloadTasksCsv } from '../../lib/exportUtils';
import { getPriorityLabel, PRIORITY_BADGE_CLASS } from '../../lib/priorityUtils';
import type { SubTaskRecord, TaskPriority, TaskRecord, TaskStatus } from '../../types/workpilot';

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
];

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

type DeadlineFilter = 'all' | 'overdue' | 'due_soon' | 'unspecified';
type SourceFilter = 'all' | 'meeting' | 'manual';

export function TasksView() {
  const {
    workspace,
    createTask,
    updateTask,
    deleteTask,
    convertMeetingTasks,
    openMeetingInHistory,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState<'kanban' | 'list' | 'timeline'>('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [sortBy, setSortBy] = useState<'deadline' | 'priority' | 'newest'>('deadline');
  const [urgentFocusColumn, setUrgentFocusColumn] = useState<TaskStatus | null>(null);

  // Drag & drop state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  // Inline states
  const [addingSubtaskFor, setAddingSubtaskFor] = useState<string | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [confirmingOwnerFor, setConfirmingOwnerFor] = useState<string | null>(null);
  const [quickOwnerValue, setQuickOwnerValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [syncingActions, setSyncingActions] = useState(false);

  // Global view feedback & error
  const [bannerFeedback, setBannerFeedback] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Create / Edit Task modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formOwner, setFormOwner] = useState('');
  const [formDeadline, setFormDeadline] = useState('');
  const [formPriority, setFormPriority] = useState<TaskPriority>('medium');
  const [formStatus, setFormStatus] = useState<TaskStatus>('todo');
  const [formGoalLabel, setFormGoalLabel] = useState('Project Goal');
  const [formTagsText, setFormTagsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const allTasks = useMemo(() => workspace?.tasks ?? [], [workspace?.tasks]);
  const allMeetings = useMemo(() => workspace?.meetings ?? [], [workspace?.meetings]);

  // Known people across meetings & existing tasks for quick owner confirmation
  const knownOwners = useMemo(() => {
    const names = new Set<string>();
    for (const t of allTasks) {
      if (!isOwnerUnconfirmed(t.owner)) names.add(t.owner.trim());
    }
    for (const m of allMeetings) {
      for (const p of m.participants) {
        if (!isOwnerUnconfirmed(p)) names.add(p.trim());
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [allTasks, allMeetings]);

  // Detect any approved meeting action items not yet synced to the task board
  const pendingMeetingSync = useMemo(() => {
    const existingTaskIds = new Set(allTasks.map((t) => t.id));
    let pendingActionCount = 0;
    const meetingIds: string[] = [];

    for (const m of allMeetings) {
      const hasPending = m.actionItems.some((item) => {
        if (!item.approved) return false;
        if (item.convertedTaskId && existingTaskIds.has(item.convertedTaskId)) return false;
        const alreadyLinked = allTasks.some(
          (t) =>
            t.sourceMeetingId === m.id &&
            (t.sourceActionItemId === item.id ||
              t.title.trim().toLowerCase() === item.title.trim().toLowerCase())
        );
        return !alreadyLinked;
      });
      if (hasPending) {
        meetingIds.push(m.id);
        pendingActionCount += m.actionItems.filter((item) => {
          if (!item.approved) return false;
          if (item.convertedTaskId && existingTaskIds.has(item.convertedTaskId)) return false;
          return !allTasks.some(
            (t) =>
              t.sourceMeetingId === m.id &&
              (t.sourceActionItemId === item.id ||
                t.title.trim().toLowerCase() === item.title.trim().toLowerCase())
          );
        }).length;
      }
    }

    return { meetingIds, pendingActionCount };
  }, [allMeetings, allTasks]);

  // Live Task Metrics
  const metrics = useMemo(() => {
    let overdueCount = 0;
    let dueSoonCount = 0;
    let unconfirmedOwnerCount = 0;
    let completedCount = 0;

    for (const t of allTasks) {
      if (t.status === 'completed') {
        completedCount += 1;
      } else {
        const urgency = getDeadlineUrgency(t.deadline, t.status);
        if (urgency.state === 'overdue') overdueCount += 1;
        if (urgency.state === 'due_today' || urgency.state === 'due_soon') dueSoonCount += 1;
        if (isOwnerUnconfirmed(t.owner)) unconfirmedOwnerCount += 1;
      }
    }

    return {
      total: allTasks.length,
      completedCount,
      overdueCount,
      dueSoonCount,
      unconfirmedOwnerCount,
    };
  }, [allTasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allTasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;

      if (ownerFilter === '__unconfirmed__') {
        if (!isOwnerUnconfirmed(t.owner)) return false;
      } else if (ownerFilter !== 'all' && t.owner.trim() !== ownerFilter) {
        return false;
      }

      if (sourceFilter === 'meeting' && !t.sourceMeetingId) return false;
      if (sourceFilter === 'manual' && Boolean(t.sourceMeetingId)) return false;

      if (deadlineFilter !== 'all') {
        const urgency = getDeadlineUrgency(t.deadline, t.status);
        if (deadlineFilter === 'overdue' && urgency.state !== 'overdue') return false;
        if (
          deadlineFilter === 'due_soon' &&
          urgency.state !== 'due_today' &&
          urgency.state !== 'due_soon'
        ) {
          return false;
        }
        if (deadlineFilter === 'unspecified' && urgency.state !== 'unspecified') return false;
      }

      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.owner.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.sourceMeetingTitle || '').toLowerCase().includes(q) ||
        (t.tags ?? []).some((tag) => tag.toLowerCase().includes(q))
      );
    });

    return list.slice().sort((a, b) => {
      if (sortBy === 'priority') {
        const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (rankDiff !== 0) return rankDiff;
      }
      if (sortBy === 'newest') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      const urgA = getDeadlineUrgency(a.deadline, a.status);
      const urgB = getDeadlineUrgency(b.deadline, b.status);
      if (urgA.sortKey !== urgB.sortKey) return urgA.sortKey - urgB.sortKey;
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    });
  }, [
    allTasks,
    search,
    statusFilter,
    priorityFilter,
    ownerFilter,
    deadlineFilter,
    sourceFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    ownerFilter !== 'all' ||
    deadlineFilter !== 'all' ||
    sourceFilter !== 'all' ||
    urgentFocusColumn !== null;

  const clearAllFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setOwnerFilter('all');
    setDeadlineFilter('all');
    setSourceFilter('all');
    setUrgentFocusColumn(null);
  };

  const handleSyncPendingMeetingActions = async () => {
    if (pendingMeetingSync.meetingIds.length === 0) return;
    setSyncingActions(true);
    setBannerError(null);
    setBannerFeedback(null);
    let totalCreated = 0;
    let totalSkipped = 0;

    try {
      for (const meetingId of pendingMeetingSync.meetingIds) {
        const res = await convertMeetingTasks(meetingId);
        totalCreated += res.createdCount;
        totalSkipped += res.skippedDuplicates;
      }
      setBannerFeedback(
        totalCreated > 0
          ? `Synced ${totalCreated} approved meeting action item(s) to your task board.`
          : `All approved action items (${totalSkipped}) are already synced without duplicates.`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to sync meeting action items.');
    } finally {
      setSyncingActions(false);
    }
  };

  const openCreateModal = (initialStatus: TaskStatus = 'todo') => {
    setEditingTask(null);
    setFormTitle('');
    setFormDesc('');
    setFormOwner('');
    setFormDeadline(new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10));
    setFormPriority('medium');
    setFormStatus(initialStatus);
    setFormGoalLabel('Project Goal');
    setFormTagsText('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (task: TaskRecord) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDesc(task.description);
    setFormOwner(isOwnerUnconfirmed(task.owner) ? '' : task.owner);
    setFormDeadline(task.deadline);
    setFormPriority(task.priority);
    setFormStatus(task.status);
    setFormGoalLabel(task.goalLabel || (task.sourceMeetingId ? 'Meeting Action' : 'Project Goal'));
    setFormTagsText((task.tags ?? []).join(', '));
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setModalError('Task title is required.');
      return;
    }
    setSaving(true);
    setModalError(null);
    setBannerError(null);
    setBannerFeedback(null);

    const parsedTags = formTagsText
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 5);

    try {
      if (editingTask) {
        await updateTask(editingTask.id, {
          title: formTitle.trim(),
          description: formDesc.trim(),
          owner: formOwner.trim() || 'Not Specified',
          deadline: formDeadline.trim() || 'Not Specified',
          priority: formPriority,
          status: formStatus,
          goalLabel: formGoalLabel.trim() || undefined,
          tags: parsedTags,
        });
        setBannerFeedback(`Updated "${formTitle.trim()}" and saved to workspace.`);
      } else {
        await createTask({
          title: formTitle.trim(),
          description: formDesc.trim(),
          owner: formOwner.trim() || 'Not Specified',
          deadline: formDeadline.trim() || 'Not Specified',
          priority: formPriority,
          status: formStatus,
          goalLabel: formGoalLabel.trim() || undefined,
          tags: parsedTags,
        });
        setBannerFeedback(`Created "${formTitle.trim()}" and saved to workspace.`);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatusImmediate = async (task: TaskRecord, targetStatus: TaskStatus) => {
    if (task.status === targetStatus) return;
    setBannerError(null);
    setBannerFeedback(null);
    try {
      await updateTask(task.id, { status: targetStatus });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to update task status.');
    }
  };

  const handleConfirmOwnerSubmit = async (task: TaskRecord) => {
    const clean = quickOwnerValue.trim();
    if (!clean) return;
    setBannerError(null);
    setBannerFeedback(null);
    try {
      await updateTask(task.id, { owner: clean });
      setConfirmingOwnerFor(null);
      setQuickOwnerValue('');
      setBannerFeedback(`Assigned "${task.title}" to ${clean}.`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to assign owner.');
    }
  };

  const handleToggleSubtask = async (task: TaskRecord, subId: string) => {
    setBannerError(null);
    const nextSubtasks: SubTaskRecord[] = (task.subtasks ?? []).map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s
    );
    try {
      await updateTask(task.id, { subtasks: nextSubtasks });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to update subtask.');
    }
  };

  const handleAddSubtask = async (task: TaskRecord) => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) {
      setAddingSubtaskFor(null);
      return;
    }
    setBannerError(null);
    const nextSubtasks: SubTaskRecord[] = [
      ...(task.subtasks ?? []),
      { id: `sub_${Date.now()}`, title: trimmed, completed: false },
    ];
    setNewSubtaskTitle('');
    setAddingSubtaskFor(null);
    try {
      await updateTask(task.id, { subtasks: nextSubtasks });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to add subtask.');
    }
  };

  const handleDeleteTaskImmediate = async (task: TaskRecord) => {
    setBannerError(null);
    setBannerFeedback(null);
    try {
      await deleteTask(task.id);
      setConfirmDeleteId(null);
      setBannerFeedback(`Deleted "${task.title}".`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to delete task.');
    }
  };

  const handleDropOnColumn = async (targetStatus: TaskStatus, explicitTaskId?: string | null) => {
    setDragOverColumn(null);
    const idToMove = explicitTaskId || draggedTaskId;
    setDraggedTaskId(null);
    if (!idToMove) return;
    const task = allTasks.find((t) => t.id === idToMove);
    if (!task || task.status === targetStatus) return;
    await handleUpdateStatusImmediate(task, targetStatus);
  };

  const priorityTextColor = (p: TaskPriority) => {
    if (p === 'urgent') return 'text-rose-600 dark:text-rose-400 font-semibold';
    if (p === 'high') return 'text-amber-600 dark:text-amber-400 font-semibold';
    if (p === 'medium') return 'text-indigo-600 dark:text-indigo-400 font-medium';
    return 'text-slate-500 dark:text-slate-400';
  };

  // Source meeting participants for the task currently open in Edit Modal
  const editingMeetingParticipants = useMemo(() => {
    if (!editingTask?.sourceMeetingId) return [];
    const m = allMeetings.find((mtg) => mtg.id === editingTask.sourceMeetingId);
    return (m?.participants ?? []).filter((p) => !isOwnerUnconfirmed(p));
  }, [allMeetings, editingTask]);

  const ownerSuggestions = useMemo(() => {
    const merged = new Set([...editingMeetingParticipants, ...knownOwners]);
    return Array.from(merged).slice(0, 12);
  }, [editingMeetingParticipants, knownOwners]);

  const modalUrgencyPreview = useMemo(
    () => getDeadlineUrgency(formDeadline, formStatus),
    [formDeadline, formStatus]
  );

  return (
    <div className="space-y-4">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#23252C]">
        <div className="flex max-w-full items-center gap-5 overflow-x-auto pb-0.5" role="tablist" aria-label="Task view mode">
          {[
            { id: 'kanban', label: 'Kanban Board', icon: KanbanSquare },
            { id: 'list', label: 'List Table', icon: List },
            { id: 'timeline', label: 'Deadline Tracker', icon: Calendar },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setViewMode(tab.id as 'kanban' | 'list' | 'timeline')}
                className={`inline-flex items-center gap-2 border-b-2 pb-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#5B5CE6] text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => downloadTasksCsv(filteredTasks)}
          disabled={filteredTasks.length === 0}
          className="mb-2 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-200 dark:hover:bg-[#272A34] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {/* Live Task Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 dark:border-[#2A2D37] dark:bg-[#1D1F26]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Tasks</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {metrics.total}
            <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
              ({metrics.completedCount} done)
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDeadlineFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))}
          className={`rounded-lg border px-4 py-2.5 text-left transition-colors ${
            deadlineFilter === 'overdue'
              ? 'border-rose-500 bg-rose-50 dark:border-rose-500/70 dark:bg-rose-950/25'
              : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:hover:bg-[#23262F]'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Overdue</p>
          <p
            className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
              metrics.overdueCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {metrics.overdueCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setDeadlineFilter((prev) => (prev === 'due_soon' ? 'all' : 'due_soon'))}
          className={`rounded-lg border px-4 py-2.5 text-left transition-colors ${
            deadlineFilter === 'due_soon'
              ? 'border-amber-500 bg-amber-50 dark:border-amber-500/70 dark:bg-amber-950/25'
              : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:hover:bg-[#23262F]'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Due Within 3 Days</p>
          <p
            className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
              metrics.dueSoonCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {metrics.dueSoonCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setOwnerFilter((prev) => (prev === '__unconfirmed__' ? 'all' : '__unconfirmed__'))
          }
          className={`rounded-lg border px-4 py-2.5 text-left transition-colors ${
            ownerFilter === '__unconfirmed__'
              ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-500/70 dark:bg-indigo-950/25'
              : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:hover:bg-[#23262F]'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Needs Owner</p>
          <p
            className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
              metrics.unconfirmedOwnerCount > 0
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {metrics.unconfirmedOwnerCount}
          </p>
        </button>
      </div>

      {/* Pending Meeting Action Items Auto-Sync Banner */}
      {pendingMeetingSync.pendingActionCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-300 bg-cyan-50 px-4 py-3 text-xs text-cyan-950 dark:border-cyan-900/60 dark:bg-cyan-950/30 dark:text-cyan-100">
          <span className="tabular-nums">
            <strong>{pendingMeetingSync.pendingActionCount}</strong> approved action item(s) across{' '}
            <strong>{pendingMeetingSync.meetingIds.length}</strong> saved meeting(s) have not been converted to tasks yet.
          </span>
          <button
            type="button"
            disabled={syncingActions}
            onClick={handleSyncPendingMeetingActions}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-600 px-3 py-1.5 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingActions ? 'animate-spin' : ''}`} aria-hidden="true" />
            {syncingActions ? 'Syncing...' : 'Convert Approved Items'}
          </button>
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span>{bannerError}</span>
          <button type="button" onClick={() => setBannerError(null)} aria-label="Dismiss error">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {bannerFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          <span>{bannerFeedback}</span>
          <button type="button" onClick={() => setBannerFeedback(null)} aria-label="Dismiss status">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Action & Multi-Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => openCreateModal('todo')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#5B5CE6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F50D6] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add task
          </button>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            Showing {filteredTasks.length} of {allTasks.length}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400 whitespace-nowrap"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full xl:w-auto">
          <div className="relative col-span-2 w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 sm:top-2 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, owner, meeting..."
              aria-label="Search tasks"
              className="min-h-[40px] sm:min-h-[32px] w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-sm sm:text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | TaskStatus)}
            aria-label="Filter by status"
            className="min-h-[40px] sm:min-h-[32px] w-full sm:w-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-200"
          >
            <option value="all">All statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
            className="min-h-[40px] sm:min-h-[32px] w-full sm:w-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-200"
          >
            <option value="all">All priorities</option>
            <option value="urgent">Critical</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>

          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="Filter by assigned person"
            className="min-h-[40px] sm:min-h-[32px] w-full sm:w-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-200"
          >
            <option value="all">All owners</option>
            <option value="__unconfirmed__">Needs confirmation</option>
            {knownOwners.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>

          <select
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilter)}
            aria-label="Filter by deadline"
            className="min-h-[40px] sm:min-h-[32px] w-full sm:w-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-200"
          >
            <option value="all">All deadlines</option>
            <option value="overdue">Overdue</option>
            <option value="due_soon">Due soon (≤ 3d)</option>
            <option value="unspecified">No deadline</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
            aria-label="Filter by source"
            className="min-h-[40px] sm:min-h-[32px] w-full sm:w-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-200"
          >
            <option value="all">All sources</option>
            <option value="meeting">From Meetings</option>
            <option value="manual">Manual Tasks</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'deadline' | 'priority' | 'newest')}
            aria-label="Sort tasks"
            className="min-h-[40px] sm:min-h-[32px] col-span-2 w-full sm:w-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-200"
          >
            <option value="deadline">Sort: Soonest Deadline</option>
            <option value="priority">Sort: Priority</option>
            <option value="newest">Sort: Recently Added</option>
          </select>
        </div>
      </div>

      {/* KANBAN VIEW */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 items-start">
          {COLUMNS.map((col) => {
            let colTasks = filteredTasks.filter((t) => t.status === col.id);
            if (urgentFocusColumn === col.id) {
              colTasks = colTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high');
            }
            const isDropTarget = dragOverColumn === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverColumn !== col.id) setDragOverColumn(col.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverColumn(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                  void handleDropOnColumn(col.id, droppedId);
                }}
                className={`flex min-w-0 flex-col rounded-xl border p-3.5 transition-colors ${
                  isDropTarget
                    ? 'border-indigo-500 bg-indigo-50/50 dark:border-indigo-500 dark:bg-[#1B1D2B]'
                    : 'border-slate-200 bg-slate-100/70 dark:border-[#23252C] dark:bg-[#14151A]'
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between px-1 pb-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {col.label}
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {colTasks.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setUrgentFocusColumn((prev) => (prev === col.id ? null : col.id))
                      }
                      title="Filter high & urgent tasks in this column"
                      className={`rounded p-1 transition-colors ${
                        urgentFocusColumn === col.id
                          ? 'text-amber-400 bg-amber-500/15'
                          : 'text-amber-500/80 hover:bg-slate-200 dark:hover:bg-[#23252C]'
                      }`}
                      aria-label={`Toggle high priority focus in ${col.label}`}
                    >
                      <Zap className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreateModal(col.id)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-[#23252C]"
                      aria-label={`Add task to ${col.label}`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Column Cards */}
                <div className="space-y-3">
                  {colTasks.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-500">
                      {urgentFocusColumn === col.id
                        ? 'No urgent/high tasks in this column.'
                        : 'Drop a task here or add one below.'}
                    </p>
                  ) : (
                    colTasks.map((task) => {
                      const subtasks = task.subtasks ?? [];
                      const doneSubtasks = subtasks.filter((s) => s.completed).length;
                      const isDragging = draggedTaskId === task.id;
                      const urgency = getDeadlineUrgency(task.deadline, task.status);
                      const ownerUnconfirmed = isOwnerUnconfirmed(task.owner);

                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', task.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggedTaskId(task.id);
                          }}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverColumn(null);
                          }}
                          className={`group rounded-lg border bg-white p-3.5 transition-all cursor-grab active:cursor-grabbing dark:bg-[#1D1F26] ${
                            isDragging
                              ? 'rotate-1 scale-[1.01] border-indigo-500 opacity-90 shadow-xl'
                              : urgency.state === 'overdue'
                              ? 'border-rose-300 dark:border-rose-900/60'
                              : 'border-slate-200 hover:border-slate-300 dark:border-[#2A2D37] dark:hover:border-[#3A3E4C]'
                          }`}
                        >
                          {/* Title + Completion Toggle + Edit/Delete */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateStatusImmediate(
                                    task,
                                    task.status === 'completed' ? 'todo' : 'completed'
                                  )
                                }
                                className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-500 dark:text-slate-500"
                                aria-label={
                                  task.status === 'completed'
                                    ? `Mark ${task.title} incomplete`
                                    : `Mark ${task.title} complete`
                                }
                              >
                                {task.status === 'completed' ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                ) : (
                                  <Circle className="h-4 w-4" />
                                )}
                              </button>
                              <h4
                                className={`text-[13px] font-semibold leading-snug ${
                                  task.status === 'completed'
                                    ? 'line-through text-slate-500 dark:text-slate-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </h4>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditModal(task)}
                                className="rounded p-1 text-slate-400 hover:text-indigo-500"
                                aria-label="Edit task"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              {confirmDeleteId === task.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteTaskImmediate(task)}
                                    className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded px-1 py-0.5 text-[10px] text-slate-500 hover:text-slate-700 dark:text-slate-400"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(task.id)}
                                  className="rounded p-1 text-slate-400 hover:text-rose-500"
                                  aria-label="Delete task"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Task Description */}
                          {task.description && (
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {task.description}
                            </p>
                          )}

                          {/* Source Meeting Reference & Tags */}
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            {task.sourceMeetingId && task.sourceMeetingTitle ? (
                              <button
                                type="button"
                                onClick={() => openMeetingInHistory(task.sourceMeetingId!)}
                                className="inline-flex max-w-full items-center gap-1 truncate font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                                title={`Open source meeting: ${task.sourceMeetingTitle}`}
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span className="truncate">{task.sourceMeetingTitle}</span>
                              </button>
                            ) : (
                              <span className="text-slate-500 dark:text-slate-400">
                                {task.goalLabel || 'Manual Task'}
                              </span>
                            )}

                            {(task.tags ?? []).length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                {(task.tags ?? []).slice(0, 2).map((tag) => (
                                  <span key={tag}>#{tag}</span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Assigned Owner Row (with inline confirmation if Not Specified) */}
                          <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-[#262933] text-xs">
                            {confirmingOwnerFor === task.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  void handleConfirmOwnerSubmit(task);
                                }}
                                className="flex items-center gap-1.5"
                              >
                                <input
                                  type="text"
                                  list="workpilot-known-owners"
                                  autoFocus
                                  value={quickOwnerValue}
                                  onChange={(e) => setQuickOwnerValue(e.target.value)}
                                  placeholder="Enter or pick owner..."
                                  className="min-w-0 flex-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                                />
                                <button
                                  type="submit"
                                  className="rounded bg-[#5B5CE6] px-2 py-1 text-[11px] font-semibold text-white"
                                >
                                  Assign
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmingOwnerFor(null)}
                                  className="p-1 text-slate-400 hover:text-slate-200"
                                  aria-label="Cancel owner assignment"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </form>
                            ) : (
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-slate-700 dark:text-slate-300">
                                  Owner:{' '}
                                  <strong
                                    className={
                                      ownerUnconfirmed
                                        ? 'font-semibold text-amber-600 dark:text-amber-400'
                                        : 'font-semibold text-slate-900 dark:text-white'
                                    }
                                  >
                                    {task.owner}
                                  </strong>
                                </span>
                                {ownerUnconfirmed && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmingOwnerFor(task.id);
                                      setQuickOwnerValue('');
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400 shrink-0"
                                  >
                                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                                    Confirm
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Deadline, Urgency, Priority, Status Mover, Subtasks */}
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono text-slate-600 dark:text-slate-300">
                                {task.deadline}
                              </span>
                              {urgency.state === 'overdue' && (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-rose-600 dark:text-rose-400">
                                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  {urgency.label}
                                </span>
                              )}
                              {(urgency.state === 'due_today' || urgency.state === 'due_soon') && (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  {urgency.label}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <span
                                className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE_CLASS[task.priority]}`}
                              >
                                {getPriorityLabel(task.priority)}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400">
                                <ListTodo className="h-3 w-3" aria-hidden="true" />
                                {subtasks.length > 0 ? `${doneSubtasks}/${subtasks.length}` : '0'}
                              </span>
                            </div>
                          </div>

                          {/* Accessible Status Selector (Keyboard & Mobile friendly alongside Drag & Drop) */}
                          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                            <label
                              htmlFor={`status-${task.id}`}
                              className="text-slate-500 dark:text-slate-400"
                            >
                              Status
                            </label>
                            <select
                              id={`status-${task.id}`}
                              value={task.status}
                              onChange={(e) =>
                                void handleUpdateStatusImmediate(task, e.target.value as TaskStatus)
                              }
                              className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-[#2E3240] dark:bg-[#14151A] dark:text-slate-200"
                            >
                              <option value="todo">To Do</option>
                              <option value="in_progress">In Progress</option>
                              <option value="completed">Completed</option>
                            </select>
                          </div>

                          {/* Inline Sub-tasks Checklist */}
                          <div className="mt-2.5 border-t border-slate-100 pt-2.5 dark:border-[#262933] space-y-1.5">
                            {subtasks.map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => void handleToggleSubtask(task, sub.id)}
                                className="flex w-full items-start gap-2 border-b border-slate-100 pb-1.5 text-left text-xs last:border-b-0 last:pb-0 dark:border-[#252731]"
                              >
                                <span
                                  className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border text-[10px] ${
                                    sub.completed
                                      ? 'border-emerald-500 bg-emerald-500 text-white'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {sub.completed ? '✓' : ''}
                                </span>
                                <span
                                  className={`leading-snug ${
                                    sub.completed
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {sub.title}
                                </span>
                              </button>
                            ))}

                            {addingSubtaskFor === task.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  void handleAddSubtask(task);
                                }}
                                className="flex items-center gap-1.5 pt-1"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={newSubtaskTitle}
                                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                                  placeholder="Sub-task title..."
                                  className="flex-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                                />
                                <button
                                  type="submit"
                                  className="rounded bg-[#5B5CE6] px-2 py-1 text-[11px] font-semibold text-white"
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingSubtaskFor(null);
                                    setNewSubtaskTitle('');
                                  }}
                                  className="p-1 text-slate-400 hover:text-slate-200"
                                  aria-label="Cancel sub-task"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingSubtaskFor(task.id);
                                  setNewSubtaskTitle('');
                                }}
                                className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                <span>Add sub-task</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Column Footer + Add task button */}
                <button
                  type="button"
                  onClick={() => openCreateModal(col.id)}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 py-2 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-300 dark:hover:bg-[#262933] dark:hover:text-white transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add task</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* LIST TABLE VIEW */}
      {viewMode === 'list' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-[#2A2D37] dark:bg-[#1D1F26]">
          {filteredTasks.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks match your current filters.
            </div>
          ) : (
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-[#2A2D37] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Task &amp; Source</th>
                  <th className="px-4 py-3">Assigned Owner</th>
                  <th className="px-4 py-3">Subtasks</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#262933]">
                {filteredTasks.map((task) => {
                  const subs = task.subtasks ?? [];
                  const done = subs.filter((s) => s.completed).length;
                  const urgency = getDeadlineUrgency(task.deadline, task.status);
                  const unconfirmed = isOwnerUnconfirmed(task.owner);

                  return (
                    <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-[#23262F]">
                      <td className="px-4 py-3 max-w-md">
                        <p className="font-medium text-slate-900 dark:text-white">{task.title}</p>
                        {task.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                            {task.description}
                          </p>
                        )}
                        {task.sourceMeetingId && task.sourceMeetingTitle ? (
                          <button
                            type="button"
                            onClick={() => openMeetingInHistory(task.sourceMeetingId!)}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            {task.sourceMeetingTitle}
                          </button>
                        ) : (
                          <p className="mt-0.5 text-xs text-slate-400">Manual Task</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            unconfirmed
                              ? 'font-semibold text-amber-600 dark:text-amber-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }
                        >
                          {task.owner}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {subs.length > 0 ? `${done}/${subs.length}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_BADGE_CLASS[task.priority]}`}
                        >
                          {getPriorityLabel(task.priority)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <span className="font-mono text-slate-700 dark:text-slate-200">{task.deadline}</span>
                        {(urgency.state === 'overdue' ||
                          urgency.state === 'due_today' ||
                          urgency.state === 'due_soon') && (
                          <p
                            className={`mt-0.5 font-semibold ${
                              urgency.state === 'overdue'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {urgency.label}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            void handleUpdateStatusImmediate(task, e.target.value as TaskStatus)
                          }
                          aria-label={`Change status for ${task.title}`}
                          className="rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(task)}
                          className="mr-3 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          Edit
                        </button>
                        {confirmDeleteId === task.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDeleteTaskImmediate(task)}
                              className="mr-2 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-slate-500 hover:underline"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(task.id)}
                            className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* SMART DEADLINE TRACKER (5-bucket view) */}
      {viewMode === 'timeline' && (() => {
        const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local timezone';
        const todayFormatted = new Intl.DateTimeFormat(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).format(new Date());

        const buckets: Array<{
          key: 'overdue' | 'due_today' | 'upcoming' | 'completed' | 'unspecified';
          title: string;
          subtitle: string;
          accent: string;
          badgeClass: string;
          cardClass: string;
          tasks: TaskRecord[];
        }> = [
          {
            key: 'overdue',
            title: 'Overdue',
            subtitle: 'Past due and not yet completed',
            accent: 'text-rose-600 dark:text-rose-400',
            badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
            cardClass: 'border-rose-300 bg-rose-50/40 dark:border-rose-900/60 dark:bg-rose-950/15',
            tasks: [],
          },
          {
            key: 'due_today',
            title: 'Due today',
            subtitle: `Scheduled for ${todayFormatted}`,
            accent: 'text-amber-600 dark:text-amber-400',
            badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
            cardClass: 'border-amber-300 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/15',
            tasks: [],
          },
          {
            key: 'upcoming',
            title: 'Upcoming',
            subtitle: 'Future scheduled deadlines',
            accent: 'text-cyan-700 dark:text-cyan-400',
            badgeClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
            cardClass: 'border-slate-200 bg-slate-50 dark:border-[#2A2D37] dark:bg-[#14151A]',
            tasks: [],
          },
          {
            key: 'completed',
            title: 'Completed',
            subtitle: 'Marked complete',
            accent: 'text-emerald-700 dark:text-emerald-400',
            badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
            cardClass: 'border-slate-200 bg-slate-50/60 dark:border-[#2A2D37] dark:bg-[#14151A]/70 opacity-85',
            tasks: [],
          },
          {
            key: 'unspecified',
            title: 'No deadline specified',
            subtitle: 'Deadlines missing from transcript are never invented',
            accent: 'text-slate-600 dark:text-slate-400',
            badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
            cardClass: 'border-slate-200 bg-slate-50 dark:border-[#2A2D37] dark:bg-[#14151A]',
            tasks: [],
          },
        ];

        for (const task of filteredTasks) {
          const urgency = getDeadlineUrgency(task.deadline, task.status);
          if (urgency.state === 'overdue') buckets[0].tasks.push(task);
          else if (urgency.state === 'due_today') buckets[1].tasks.push(task);
          else if (urgency.state === 'due_soon' || urgency.state === 'upcoming') buckets[2].tasks.push(task);
          else if (urgency.state === 'completed') buckets[3].tasks.push(task);
          else buckets[4].tasks.push(task);
        }

        for (const b of buckets) {
          b.tasks.sort((a, c) => {
            const ua = getDeadlineUrgency(a.deadline, a.status).sortKey;
            const uc = getDeadlineUrgency(c.deadline, c.status).sortKey;
            if (ua !== uc) return ua - uc;
            return PRIORITY_RANK[a.priority] - PRIORITY_RANK[c.priority];
          });
        }

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-300">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-violet-500" aria-hidden="true" />
                <span>
                  Calculated using your local date <strong className="font-semibold text-slate-900 dark:text-white">{todayFormatted}</strong> ({localTz}).
                </span>
              </div>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {filteredTasks.length} matching task{filteredTasks.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-[#2A2D37] dark:bg-[#1D1F26] dark:text-slate-400">
                No tasks match your current filters.
              </div>
            ) : (
              buckets.map((bucket) => (
                <section
                  key={bucket.key}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2A2D37] dark:bg-[#1D1F26] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-[#2A2D37]">
                    <div>
                      <h3 className={`text-sm font-semibold ${bucket.accent}`}>{bucket.title}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{bucket.subtitle}</p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded border px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${bucket.badgeClass}`}
                    >
                      {bucket.tasks.length}
                    </span>
                  </div>

                  {bucket.tasks.length === 0 ? (
                    <p className="py-2 text-xs text-slate-400 dark:text-slate-500">
                      No tasks in this group.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {bucket.tasks.map((task) => {
                        const urgency = getDeadlineUrgency(task.deadline, task.status);
                        return (
                          <div
                            key={task.id}
                            className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center ${bucket.cardClass}`}
                          >
                            <div className="flex items-start gap-4 min-w-0">
                              <div className="w-32 shrink-0 pt-0.5 tabular-nums">
                                <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                  {task.deadline}
                                </p>
                                <p className={`mt-0.5 text-[11px] font-semibold ${bucket.accent}`}>
                                  {urgency.label}
                                </p>
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {task.title}
                                  </p>
                                  <span
                                    className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE_CLASS[task.priority]}`}
                                  >
                                    {getPriorityLabel(task.priority)}
                                  </span>
                                </div>
                                {task.description && (
                                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                                    {task.description}
                                  </p>
                                )}
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                  <span>Owner: {task.owner}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="capitalize">Status: {task.status.replace('_', ' ')}</span>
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
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={task.status}
                                onChange={(e) =>
                                  void handleUpdateStatusImmediate(task, e.target.value as TaskStatus)
                                }
                                aria-label={`Change status for ${task.title}`}
                                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                              >
                                <option value="todo">To Do</option>
                                <option value="in_progress">In Progress</option>
                                <option value="completed">Completed</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => openEditModal(task)}
                                className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#343746] dark:text-slate-200 dark:hover:bg-[#23252C]"
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))
            )}
          </div>
        );
      })()}

      <datalist id="workpilot-known-owners">
        {knownOwners.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Create / Edit Task Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingTask ? 'Edit Task' : 'Create Task'}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-[#2A2D37] dark:bg-[#1D1F26]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-[#2A2D37]">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {editingTask ? 'Edit Task' : 'Create Task'}
                </h3>
                {editingTask?.sourceMeetingTitle && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    Source meeting: {editingTask.sourceMeetingTitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {modalError && (
              <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">{modalError}</p>
            )}

            <form onSubmit={handleSaveTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Assigned Person (Owner)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    list="workpilot-known-owners"
                    value={formOwner}
                    onChange={(e) => setFormOwner(e.target.value)}
                    placeholder="Not Specified (confirm owner)"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                  />
                  {ownerSuggestions.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {ownerSuggestions.slice(0, 4).map((person) => (
                        <button
                          key={person}
                          type="button"
                          onClick={() => setFormOwner(person)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600 hover:border-indigo-400 hover:text-indigo-600 dark:border-[#343746] dark:text-slate-300 dark:hover:text-indigo-400"
                        >
                          {person}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Deadline
                    </label>
                    <button
                      type="button"
                      onClick={() => setFormDeadline('Not Specified')}
                      className="text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      Set Not Specified
                    </button>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={40}
                      value={formDeadline}
                      onChange={(e) => setFormDeadline(e.target.value)}
                      placeholder="YYYY-MM-DD or Not Specified"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                    />
                    <input
                      type="date"
                      value={modalUrgencyPreview.isoDate || ''}
                      onChange={(e) => {
                        if (e.target.value) setFormDeadline(e.target.value);
                      }}
                      aria-label="Pick deadline date"
                      className="w-10 rounded-lg border border-slate-300 bg-white px-1.5 py-2 text-xs text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Goal Category
                  </label>
                  <select
                    value={formGoalLabel}
                    onChange={(e) => setFormGoalLabel(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                  >
                    <option value="Project Goal">Project Goal</option>
                    <option value="Team Goal">Team Goal</option>
                    <option value="Meeting Action">Meeting Action</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={formTagsText}
                    onChange={(e) => setFormTagsText(e.target.value)}
                    placeholder="ops, security, q1"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Priority
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                  >
                    <option value="low">Low priority</option>
                    <option value="medium">Medium priority</option>
                    <option value="high">High priority</option>
                    <option value="urgent">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as TaskStatus)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#343746] dark:bg-[#111216] dark:text-white"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#343746] dark:text-slate-200 dark:hover:bg-[#23252C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#5B5CE6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F50D6] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
