import React from 'react';
import { AlertTriangle, Sparkles, Quote, Wrench, ArrowUpRight } from 'lucide-react';
import type { MeetingRisk } from '../types/workpilot';
import { getRiskCategoryLabel, RISK_SEVERITY_CLASS } from '../lib/priorityUtils';

interface RiskCardProps {
  risk: MeetingRisk;
  sourceMeetingTitle?: string;
  sourceMeetingDate?: string;
  onOpenMeeting?: () => void;
}

export function RiskCard({
  risk,
  sourceMeetingTitle,
  sourceMeetingDate,
  onOpenMeeting,
}: RiskCardProps) {
  const isExplicit = risk.source !== 'inferred';
  const severityClass = RISK_SEVERITY_CLASS[risk.severity] || RISK_SEVERITY_CLASS.medium;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0D1324] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
          <span
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 uppercase tracking-wide ${severityClass}`}
          >
            <AlertTriangle className="h-3 w-3" />
            {risk.severity} risk
          </span>
          <span className="rounded border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-2 py-0.5 text-slate-700 dark:text-slate-300">
            {getRiskCategoryLabel(risk.category)}
          </span>
          {risk.source && (
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${
                isExplicit
                  ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                  : 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300'
              }`}
            >
              {!isExplicit && <Sparkles className="h-3 w-3" />}
              {isExplicit ? 'Explicitly stated' : 'AI-inferred'}
            </span>
          )}
        </div>

        {sourceMeetingTitle && onOpenMeeting && (
          <button
            type="button"
            onClick={onOpenMeeting}
            className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
          >
            <span className="truncate max-w-[200px]">{sourceMeetingTitle}</span>
            {sourceMeetingDate && sourceMeetingDate !== 'Not Specified' && (
              <span className="text-slate-400 font-normal">({sourceMeetingDate})</span>
            )}
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        )}
      </div>

      <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
        {risk.description}
      </p>

      {risk.evidence && (
        <div className="flex items-start gap-2 rounded-lg border border-slate-200 dark:border-white/5 bg-white dark:bg-white/[0.03] px-3 py-2">
          <Quote className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Evidence: </span>
            <span>&ldquo;{risk.evidence}&rdquo;</span>
          </div>
        </div>
      )}

      {risk.recommendedAction && (
        <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300/90 leading-relaxed">
          <Wrench className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-500" />
          <div>
            <span className="font-semibold">Recommended action: </span>
            <span>{risk.recommendedAction}</span>
          </div>
        </div>
      )}
    </div>
  );
}
