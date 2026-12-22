import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

function formatMemberDate(iso?: string): string {
  if (!iso) return 'Not Specified';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Not Specified';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function ProfileView() {
  const {
    user,
    isDemoMode,
    workspace,
    updateSettings,
    sendPasswordReset,
    setActiveSection,
    logout,
  } = useWorkspace();

  const [displayName, setDisplayName] = useState(user?.name || '');
  const [role, setRole] = useState(user?.role || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [resetSending, setResetSending] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.name);
      setRole(user.role);
    }
  }, [user]);

  const meetingsCount = workspace?.meetings.length ?? 0;
  const tasksCount = workspace?.tasks.length ?? 0;
  const completedTasksCount =
    workspace?.tasks.filter((t) => t.status === 'completed').length ?? 0;
  const reportsCount = workspace?.reports.length ?? 0;

  const initials = (user?.name || user?.email || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    const cleanRole = role.trim();
    if (!cleanName || !cleanRole) {
      setError('Full name and role are required.');
      return;
    }

    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      await updateSettings({ displayName: cleanName, role: cleanRole });
      setSavedNotice(
        isDemoMode
          ? 'Profile updated in your Demo Sandbox.'
          : 'Profile updated and saved to Cloud Firestore.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user?.email) return;
    setResetSending(true);
    setResetNotice(null);
    setError(null);
    try {
      await sendPasswordReset(user.email);
      setResetNotice(`Password reset link sent to ${user.email}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to send password reset email.'
      );
    } finally {
      setResetSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          My Profile
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Review your account identity, workspace activity totals, and security controls.
        </p>
      </div>

      {/* Identity Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-lg font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                {user?.name || 'Workspace Member'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user?.role || 'Operations Lead'} ·{' '}
                {workspace?.settings.organizationName || 'My Workspace'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>{user?.email || 'Not Specified'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Joined {formatMemberDate(user?.createdAt)}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {user?.emailVerified ? (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{isDemoMode ? 'Demo Verified' : 'Verified Account'}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>Verification Pending</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:border-red-900/70 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isDemoMode ? 'Exit Demo' : 'Log out'}</span>
            </button>
          </div>
        </div>

        {/* Account Isolation & UID */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2">
          <div className="flex items-start gap-2.5 text-xs">
            <UserIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-slate-500 dark:text-slate-400">Account UID</p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 break-all">
                {user?.id || 'Not Specified'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Storage Scope</p>
              <p className="mt-0.5 text-slate-800 dark:text-slate-200">
                {isDemoMode
                  ? 'Isolated client-side Demo Sandbox'
                  : 'Private per-user Cloud Firestore path'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Live Workspace Totals */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveSection('meeting-history')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-violet-400 transition-colors dark:border-slate-800 dark:bg-[#11182C] dark:hover:border-violet-500/70"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Saved Meetings</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {meetingsCount}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('tasks')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-violet-400 transition-colors dark:border-slate-800 dark:bg-[#11182C] dark:hover:border-violet-500/70"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Tasks</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {tasksCount}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('tasks')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-violet-400 transition-colors dark:border-slate-800 dark:bg-[#11182C] dark:hover:border-violet-500/70"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Completed Tasks</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {completedTasksCount}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('reports')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-violet-400 transition-colors dark:border-slate-800 dark:bg-[#11182C] dark:hover:border-violet-500/70"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Reports</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {reportsCount}
          </p>
        </button>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C] space-y-4"
      >
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Edit Profile Details
        </h3>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            {error}
          </div>
        )}
        {savedNotice && (
          <div
            role="status"
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
          >
            {savedNotice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="profile-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Role
            </label>
            <input
              id="profile-role"
              type="text"
              required
              maxLength={60}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {!isDemoMode && user?.email ? (
            <button
              type="button"
              disabled={resetSending}
              onClick={handleSendPasswordReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{resetSending ? 'Sending...' : 'Send Password Reset Email'}</span>
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Password reset is unavailable in Demo Mode.
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        {resetNotice && (
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {resetNotice}
          </p>
        )}
      </form>
    </div>
  );
}
