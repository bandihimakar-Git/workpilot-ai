import type { RiskCategory, TaskPriority } from '../types/workpilot';

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  urgent: 'Critical',
  high: 'High priority',
  medium: 'Medium priority',
  low: 'Low priority',
};

export const PRIORITY_BADGE_CLASS: Record<TaskPriority, string> = {
  urgent: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  high: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  medium: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  low: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
};

export const RISK_CATEGORY_LABELS: Record<RiskCategory, string> = {
  project_delay: 'Project Delay',
  unresolved_decision: 'Unresolved Decision',
  missing_responsibility: 'Missing Responsibility',
  resource_limitation: 'Resource Limitation',
  deadline_conflict: 'Deadline Conflict',
  dependency_blocker: 'Dependency / Blocker',
  other: 'General Risk',
};

export const RISK_SEVERITY_CLASS: Record<'high' | 'medium' | 'low', string> = {
  high: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export function getPriorityLabel(priority: TaskPriority): string {
  return PRIORITY_LABELS[priority] || 'Medium priority';
}

export function getRiskCategoryLabel(category?: RiskCategory): string {
  return (category && RISK_CATEGORY_LABELS[category]) || 'General Risk';
}
