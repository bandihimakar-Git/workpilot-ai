import type { TaskStatus } from '../types/workpilot';

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Parses common ISO (`YYYY-MM-DD`) and natural month-day deadlines (`December 18`, `Jan 5, 2027`)
 * into a local midnight Date. Returns null for "Not Specified", "TBD", or non-calendar labels.
 */
export function parseDeadlineDate(deadline: string, referenceDate: Date = new Date()): Date | null {
  const raw = (deadline || '').trim();
  if (!raw || /^(not specified|tbd|none|n\/a)$/i.test(raw)) {
    return null;
  }

  // Exact YYYY-MM-DD (or leading YYYY-MM-DD)
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const dt = new Date(year, month, day);
    if (dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === day) {
      return dt;
    }
    return null;
  }

  // Month Day[, Year] e.g. "December 18", "Jan 5", "Dec 18, 2026"
  const monthDayMatch = raw.match(/^([A-Za-z]{3,9})\s+(\d{1,2})(?:,?\s+(\d{4}))?$/);
  if (monthDayMatch) {
    const monthIdx = MONTH_MAP[monthDayMatch[1].toLowerCase()];
    const day = Number(monthDayMatch[2]);
    if (monthIdx === undefined || day < 1 || day > 31) return null;

    const today = startOfLocalDay(referenceDate);
    let year = monthDayMatch[3] ? Number(monthDayMatch[3]) : today.getFullYear();

    // Handle year rollover when a December meeting references "January 5" without year
    if (!monthDayMatch[3] && today.getMonth() >= 10 && monthIdx <= 1) {
      year += 1;
    }

    const dt = new Date(year, monthIdx, day);
    if (dt.getFullYear() === year && dt.getMonth() === monthIdx && dt.getDate() === day) {
      return dt;
    }
    return null;
  }

  // Fallback native Date parse only when a year is explicitly present
  if (/\b20\d{2}\b/.test(raw)) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return startOfLocalDay(parsed);
    }
  }

  return null;
}

export type DeadlineUrgencyState =
  | 'completed'
  | 'overdue'
  | 'due_today'
  | 'due_soon'
  | 'upcoming'
  | 'unspecified';

export interface DeadlineUrgencyInfo {
  state: DeadlineUrgencyState;
  daysDiff: number | null;
  label: string;
  isoDate: string | null;
  sortKey: number;
}

export function getDeadlineUrgency(
  deadline: string,
  status: TaskStatus,
  referenceDate: Date = new Date()
): DeadlineUrgencyInfo {
  const parsed = parseDeadlineDate(deadline, referenceDate);
  const isoDate = parsed
    ? `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
    : null;

  if (status === 'completed') {
    return {
      state: 'completed',
      daysDiff: parsed
        ? Math.round((parsed.getTime() - startOfLocalDay(referenceDate).getTime()) / 86_400_000)
        : null,
      label: 'Completed',
      isoDate,
      sortKey: parsed ? parsed.getTime() : Number.MAX_SAFE_INTEGER,
    };
  }

  if (!parsed) {
    return {
      state: 'unspecified',
      daysDiff: null,
      label: /^(not specified|tbd|none|n\/a)$/i.test((deadline || '').trim())
        ? 'No deadline'
        : deadline || 'No deadline',
      isoDate: null,
      sortKey: Number.MAX_SAFE_INTEGER,
    };
  }

  const today = startOfLocalDay(referenceDate);
  const daysDiff = Math.round((parsed.getTime() - today.getTime()) / 86_400_000);

  if (daysDiff < 0) {
    const overdueDays = Math.abs(daysDiff);
    return {
      state: 'overdue',
      daysDiff,
      label: overdueDays === 1 ? 'Overdue by 1d' : `Overdue by ${overdueDays}d`,
      isoDate,
      sortKey: parsed.getTime(),
    };
  }

  if (daysDiff === 0) {
    return {
      state: 'due_today',
      daysDiff: 0,
      label: 'Due today',
      isoDate,
      sortKey: parsed.getTime(),
    };
  }

  if (daysDiff <= 3) {
    return {
      state: 'due_soon',
      daysDiff,
      label: daysDiff === 1 ? 'Due tomorrow' : `Due in ${daysDiff}d`,
      isoDate,
      sortKey: parsed.getTime(),
    };
  }

  return {
    state: 'upcoming',
    daysDiff,
    label: `In ${daysDiff}d`,
    isoDate,
    sortKey: parsed.getTime(),
  };
}

export function isOwnerUnconfirmed(owner: string): boolean {
  const clean = (owner || '').trim().toLowerCase();
  return !clean || clean === 'not specified' || clean === 'unassigned' || clean === 'tbd';
}
