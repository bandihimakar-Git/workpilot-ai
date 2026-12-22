import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  ShieldAlert,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getPriorityLabel, PRIORITY_BADGE_CLASS } from '../../lib/priorityUtils';
import type { MeetingRecord, MeetingRisk, TaskRecord } from '../../types/workpilot';

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function tokenOverlap(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const wordsA = new Set(na.split(' ').filter((w) => w.length > 3));
  const wordsB = new Set(nb.split(' ').filter((w) => w.length > 3));
  if (wordsA.size === 0 || wordsB.size === 0) return false;
  let shared = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) shared += 1;
  }
  return shared / Math.min(wordsA.size, wordsB.size) >= 0.6;
}

function getLinkedProgress(meeting: MeetingRecord, allTasks: TaskRecord[]) {
  const linked = allTasks.filter((t) => t.sourceMeetingId === meeting.id);
  const completed = linked.filter((t) => t.status === 'completed').length;
  const total = linked.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : null;
  return { linked, completed, total, pct };
}

export function MeetingCompareView() {
  const { workspace, openMeetingInHistory, setActiveSection } = useWorkspace();
  const meetings = workspace?.meetings ?? [];
  const tasks = workspace?.tasks ?? [];

  const [meetingAId, setMeetingAId] = useState<string>(meetings[1]?.id ?? meetings[0]?.id ?? '');
  const [meetingBId, setMeetingBId] = useState<string>(meetings[0]?.id ?? '');

  const meetingA = useMemo(
    () => meetings.find((m) => m.id === meetingAId) ?? meetings[1] ?? meetings[0] ?? null,
    [meetings, meetingAId]
  );
  const meetingB = useMemo(
    () => meetings.find((m) => m.id === meetingBId) ?? meetings[0] ?? null,
    [meetings, meetingBId]
  );

  const comparison = useMemo(() => {
    if (!meetingA || !meetingB || meetingA.id === meetingB.id) return null;

    const progressA = getLinkedProgress(meetingA, tasks);
    const progressB = getLinkedProgress(meetingB, tasks);

    const scoreA = meetingA.intelligenceScore?.total ?? null;
    const scoreB = meetingB.intelligenceScore?.total ?? null;
    const scoreDelta = scoreA !== null && scoreB !== null ? scoreB - scoreA : null;

    const risksA = (meetingA.risks ?? []).filter((r) => r.description?.trim());
    const risksB = (meetingB.risks ?? []).filter((r) => r.description?.trim());

    const newRisks: MeetingRisk[] = risksB.filter(
      (rb) => !risksA.some((ra) => tokenOverlap(ra.description, rb.description))
    );
    const ongoingRisks: MeetingRisk[] = risksB.filter((rb) =>
      risksA.some((ra) => tokenOverlap(ra.description, rb.description))
    );
    const clearedRisks: MeetingRisk[] = risksA.filter(
      (ra) => !risksB.some((rb) => tokenOverlap(ra.description, rb.description))
    );

    const qA = (meetingA.unresolvedQuestions ?? []).filter((q) => q.trim());
    const qB = (meetingB.unresolvedQuestions ?? []).filter((q) => q.trim());
    const resolvedQuestionsHeuristic = qA.filter((qa) => {
      const stillOpen = qB.some((qb) => tokenOverlap(qa, qb));
      const echoedInDecisions = (meetingB.decisions ?? []).some((d) => tokenOverlap(qa, d));
      return !stillOpen || echoedInDecisions;
    });
    const persistentQuestions = qB.filter((qb) => qA.some((qa) => tokenOverlap(qa, qb)));
    const newQuestions = qB.filter((qb) => !qA.some((qa) => tokenOverlap(qa, qb)));

    return {
      progressA,
      progressB,
      scoreA,
      scoreB,
      scoreDelta,
      newRisks,
      ongoingRisks,
      clearedRisks,
      resolvedQuestionsHeuristic,
      persistentQuestions,
      newQuestions,
    };
  }, [meetingA, meetingB, tasks]);

  if (meetings.length < 2) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Compare Meetings
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Compare decisions, task assignments, deadlines, risks, and open questions across any two saved meetings.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-[#11182C]">
          <GitCompareArrows className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            At least two saved meetings are needed
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            You currently have {meetings.length} saved meeting{meetings.length === 1 ? '' : 's'}. Analyze another meeting to unlock side-by-side comparisons.
          </p>
          <button
            type="button"
            onClick={() => setActiveSection('new-meeting')}
            className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
          >
            Analyze New Meeting
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Compare Meetings
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Select any two saved meetings to review changes in decisions, task assignments, deadlines, project progress, risks, and open issues.
        </p>
      </div>

      {/* Selector Bar */}
      <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11182C] md:grid-cols-[1fr_auto_1fr]">
        <div>
          <label htmlFor="compare-meeting-a" className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
            Baseline Meeting (A)
          </label>
          <select
            id="compare-meeting-a"
            value={meetingA?.id ?? ''}
            onChange={(e) => setMeetingAId(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
          >
            {meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.date})
              </option>
            ))}
          </select>
        </div>

        <div className="hidden md:flex items-center justify-center pt-5 text-slate-400">
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </div>

        <div>
          <label htmlFor="compare-meeting-b" className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
            Comparison Meeting (B)
          </label>
          <select
            id="compare-meeting-b"
            value={meetingB?.id ?? ''}
            onChange={(e) => setMeetingBId(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
          >
            {meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.date})
              </option>
            ))}
          </select>
        </div>
      </div>

      {!comparison || !meetingA || !meetingB ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Select two different meetings to generate a side-by-side comparison.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Overview Delta */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { label: 'Meeting A', m: meetingA, progress: comparison.progressA, score: comparison.scoreA },
              { label: 'Meeting B', m: meetingB, progress: comparison.progressB, score: comparison.scoreB },
            ].map(({ label, m, progress, score }) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
                      {label}
                    </span>
                    <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-white truncate">
                      {m.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {m.date} · {m.department}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openMeetingInHistory(m.id)}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-400"
                  >
                    Open <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">AI Score</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {score !== null ? `${score}/100` : 'Not scored'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Task Progress</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {progress.pct !== null ? `${progress.pct}%` : 'No tasks'}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      {progress.completed}/{progress.total} done
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Decisions</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {(m.decisions ?? []).length}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {comparison.scoreDelta !== null && (
            <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200">
              AI-estimated Meeting Intelligence Score change from A to B:{' '}
              <strong
                className={
                  comparison.scoreDelta > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : comparison.scoreDelta < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-300'
                }
              >
                {comparison.scoreDelta > 0 ? `+${comparison.scoreDelta}` : comparison.scoreDelta} points
              </strong>{' '}
              (AI estimate, not an objective employee performance metric).
            </div>
          )}

          {/* Side-by-side Decisions */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C] space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Decisions Taken</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[meetingA, meetingB].map((m, idx) => (
                <div key={m.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A]">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {idx === 0 ? 'A' : 'B'}: {m.title}
                  </p>
                  {(m.decisions ?? []).length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">Not Specified</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {m.decisions.map((d, i) => (
                        <li key={i} className="flex gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500 mt-0.5" aria-hidden="true" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Task Assignments & Deadlines */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C] space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Task Assignments &amp; Deadlines
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[meetingA, meetingB].map((m, idx) => {
                const linked = tasks.filter((t) => t.sourceMeetingId === m.id);
                return (
                  <div key={m.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A] space-y-2.5">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {idx === 0 ? 'A' : 'B'}: {m.title} ({m.actionItems.length} extracted)
                    </p>
                    {m.actionItems.length === 0 ? (
                      <p className="text-xs text-slate-500">No action items recorded.</p>
                    ) : (
                      <div className="space-y-2">
                        {m.actionItems.map((ai) => {
                          const synced = linked.find(
                            (t) => normalizeText(t.title) === normalizeText(ai.title)
                          );
                          return (
                            <div
                              key={ai.id}
                              className="rounded-md border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-[#11182C]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-slate-900 dark:text-white">{ai.title}</span>
                                <span
                                  className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE_CLASS[ai.priority]}`}
                                >
                                  {getPriorityLabel(ai.priority)}
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                <span>Owner: {ai.owner}</span>
                                <span>·</span>
                                <span className="font-mono tabular-nums">Due: {ai.deadline}</span>
                                {synced && (
                                  <>
                                    <span>·</span>
                                    <span className="capitalize font-medium text-cyan-700 dark:text-cyan-400">
                                      {synced.status.replace('_', ' ')}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Risks & Issues Comparison */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C] space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-500" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Risk Comparison</h3>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-rose-600 dark:text-rose-400">
                    New Risks in Meeting B ({comparison.newRisks.length})
                  </p>
                  {comparison.newRisks.length === 0 ? (
                    <p className="mt-1 text-slate-500">None detected.</p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {comparison.newRisks.map((r, i) => (
                        <li key={i}>• [{r.severity.toUpperCase()}] {r.description}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="font-semibold text-amber-600 dark:text-amber-400">
                    Recurring Risks in Both ({comparison.ongoingRisks.length})
                  </p>
                  {comparison.ongoingRisks.length === 0 ? (
                    <p className="mt-1 text-slate-500">None detected.</p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {comparison.ongoingRisks.map((r, i) => (
                        <li key={i}>• [{r.severity.toUpperCase()}] {r.description}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Risks Only in Meeting A ({comparison.clearedRisks.length})
                  </p>
                  {comparison.clearedRisks.length === 0 ? (
                    <p className="mt-1 text-slate-500">None detected.</p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {comparison.clearedRisks.map((r, i) => (
                        <li key={i}>• [{r.severity.toUpperCase()}] {r.description}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Resolved vs Unresolved Issues
                  </h3>
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Text-match estimate</span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Potentially Resolved Since A ({comparison.resolvedQuestionsHeuristic.length})
                  </p>
                  {comparison.resolvedQuestionsHeuristic.length === 0 ? (
                    <p className="mt-1 text-slate-500">No earlier questions appear closed in B.</p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {comparison.resolvedQuestionsHeuristic.map((q, i) => (
                        <li key={i}>• {q}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="font-semibold text-amber-600 dark:text-amber-400">
                    Still Unresolved ({comparison.persistentQuestions.length})
                  </p>
                  {comparison.persistentQuestions.length === 0 ? (
                    <p className="mt-1 text-slate-500">No matching open questions carried over.</p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {comparison.persistentQuestions.map((q, i) => (
                        <li key={i}>• {q}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="font-semibold text-cyan-600 dark:text-cyan-400">
                    New Open Questions in B ({comparison.newQuestions.length})
                  </p>
                  {comparison.newQuestions.length === 0 ? (
                    <p className="mt-1 text-slate-500">None raised in Meeting B.</p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {comparison.newQuestions.map((q, i) => (
                        <li key={i}>• {q}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
