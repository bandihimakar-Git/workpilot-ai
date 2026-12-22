import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { EmailTone } from '../../types/workpilot';

export function SettingsView() {
  const {
    user,
    isDemoMode,
    workspace,
    theme,
    setTheme,
    updateSettings,
    sendPasswordReset,
    logout,
  } = useWorkspace();

  const [displayName, setDisplayName] = useState(user?.name || '');
  const [role, setRole] = useState(user?.role || '');
  const [organizationName, setOrganizationName] = useState(
    workspace?.settings.organizationName || 'My Workspace'
  );
  const [defaultEmailTone, setDefaultEmailTone] = useState<EmailTone>(
    workspace?.settings.defaultEmailTone || 'executive'
  );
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

  useEffect(() => {
    if (workspace?.settings) {
      setOrganizationName(workspace.settings.organizationName);
      setDefaultEmailTone(workspace.settings.defaultEmailTone);
    }
  }, [workspace?.settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      await updateSettings({
        displayName: displayName.trim(),
        role: role.trim(),
        organizationName: organizationName.trim(),
        defaultEmailTone,
        theme,
      });
      setSavedNotice(
        isDemoMode
          ? 'Demo preferences updated locally for this session (not written to Cloud Firestore).'
          : 'Workspace preferences saved to Cloud Firestore.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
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
      setResetNotice(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setResetSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Workspace Settings
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your profile, appearance, email defaults, and Firebase account security.
        </p>
      </div>

      {/* Account & Verification Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Account &amp; Authentication Status
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {user?.email} · {isDemoMode ? 'Isolated Demo Sandbox' : 'Cloud Firestore Private Workspace'}
            </p>
          </div>
          {user?.emailVerified ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{isDemoMode ? 'Demo Verified' : 'Firebase Email Verified'}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Verification Required</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isDemoMode
              ? 'You are exploring an isolated demo workspace.'
              : 'Manage your session or request a secure Firebase password reset link.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {!isDemoMode && user?.email && (
              <button
                type="button"
                disabled={resetSending}
                onClick={handleSendPasswordReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{resetSending ? 'Sending...' : 'Reset Password'}</span>
              </button>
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
        {resetNotice && (
          <p className="mt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {resetNotice}
          </p>
        )}
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C] space-y-5"
      >
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Profile &amp; Workspace Preferences
        </h3>

        {error && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
            {savedNotice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Role
            </label>
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Organization / Workspace Name
            </label>
            <input
              type="text"
              required
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Default Follow-Up Email Tone
            </label>
            <select
              value={defaultEmailTone}
              onChange={(e) => setDefaultEmailTone(e.target.value as EmailTone)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            >
              <option value="executive">Executive Summary</option>
              <option value="collaborative">Collaborative Team Recap</option>
              <option value="action_focused">Action &amp; Deadline Focused</option>
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Appearance Mode
          </span>
          <div className="mt-2 inline-flex rounded-lg bg-slate-100 p-1 dark:bg-[#090D1A]">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                theme === 'dark'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Dark Navy
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Light Mode
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>
    </div>
  );
}
