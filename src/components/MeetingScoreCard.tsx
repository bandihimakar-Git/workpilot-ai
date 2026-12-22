import React from 'react';
import { Gauge, Lightbulb, Info } from 'lucide-react';
import type { MeetingIntelligenceScore } from '../types/workpilot';

interface MeetingScoreCardProps {
  score?: MeetingIntelligenceScore;
  isDemo?: boolean;
  compact?: boolean;
}

const RUBRIC_ROWS: Array<{
  key: keyof Pick<
    MeetingIntelligenceScore,
    | 'clarityOfObjectives'
    | 'clearDecisions'
    | 'assignedResponsibilities'
    | 'definedDeadlines'
    | 'resolutionOfPoints'
  >;
  label: string;
}> = [
  { key: 'clarityOfObjectives', label: 'Clarity of objectives' },
  { key: 'clearDecisions', label: 'Clear decisions' },
  { key: 'assignedResponsibilities', label: 'Assigned responsibilities' },
  { key: 'definedDeadlines', label: 'Defined deadlines' },
  { key: 'resolutionOfPoints', label: 'Resolution of discussion points' },
];

function scoreTone(total: number): { text: string; bar: string; ring: string; label: string } {
  if (total >= 80) {
    return {
      text: 'text-emerald-400',
      bar: 'bg-emerald-500',
      ring: 'border-emerald-500/30 bg-emerald-500/10',
      label: 'Strong clarity',
    };
  }
  if (total >= 60) {
    return {
      text: 'text-violet-300',
      bar: 'bg-violet-500',
      ring: 'border-violet-500/30 bg-violet-500/10',
      label: 'Moderate clarity',
    };
  }
  return {
    text: 'text-amber-400',
    bar: 'bg-amber-500',
    ring: 'border-amber-500/30 bg-amber-500/10',
    label: 'Needs follow-up',
  };
}

export function MeetingScoreCard({ score, isDemo = false, compact = false }: MeetingScoreCardProps) {
  if (!score) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11182C] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-violet-500/15 text-violet-400 flex items-center justify-center">
              <Gauge className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Meeting Intelligence Score
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Score not calculated for this earlier saved meeting record.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const tone = scoreTone(score.total);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11182C] p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Meeting Intelligence Score
            </h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Info className="h-3.5 w-3.5 shrink-0 text-violet-400" />
              <span>
                {isDemo
                  ? 'Precomputed sample estimate (Demo Mode — not live Gemini) — '
                  : 'AI-estimated score — '}
                not an objective employee performance measurement.
              </span>
            </p>
          </div>
        </div>

        <div
          className={`flex items-baseline gap-1.5 rounded-xl border px-4 py-2 shrink-0 ${tone.ring}`}
        >
          <span className={`text-2xl font-bold tabular-nums ${tone.text}`}>{score.total}</span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">/ 100</span>
          <span className="ml-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            {tone.label}
          </span>
        </div>
      </div>

      <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
        {RUBRIC_ROWS.map(({ key, label }) => {
          const item = score[key];
          const pct = Math.max(0, Math.min(100, Math.round((item.score / 20) * 100)));
          return (
            <div
              key={key}
              className="rounded-lg border border-slate-200/80 dark:border-white/5 bg-slate-50 dark:bg-[#0D1324] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {label}
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                  {item.score} / 20
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${tone.bar}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              {item.explanation && (
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {score.improvementSuggestions.length > 0 && (
        <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Improvement Suggestions</span>
          </div>
          <ul className="space-y-1.5">
            {score.improvementSuggestions.map((tip, idx) => (
              <li
                key={idx}
                className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 flex gap-2"
              >
                <span className="text-violet-400 font-semibold">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
