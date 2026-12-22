/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState } from 'react';
import { Loader2, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { LandingPage } from './components/LandingPage';
import { ViewSkeleton, WorkspaceShellSkeleton } from './components/Skeletons';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';

const WorkspaceLayout = lazy(() =>
  import('./components/WorkspaceLayout').then((m) => ({ default: m.WorkspaceLayout }))
);
const ActivityHistoryView = lazy(() =>
  import('./components/views/ActivityHistoryView').then((m) => ({ default: m.ActivityHistoryView }))
);
const AiAssistantView = lazy(() =>
  import('./components/views/AiAssistantView').then((m) => ({ default: m.AiAssistantView }))
);
const AnalyticsView = lazy(() =>
  import('./components/views/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const DashboardView = lazy(() =>
  import('./components/views/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const EmailAssistantView = lazy(() =>
  import('./components/views/EmailAssistantView').then((m) => ({ default: m.EmailAssistantView }))
);
const MeetingAnalyzerView = lazy(() =>
  import('./components/views/MeetingAnalyzerView').then((m) => ({ default: m.MeetingAnalyzerView }))
);
const MeetingCompareView = lazy(() =>
  import('./components/views/MeetingCompareView').then((m) => ({ default: m.MeetingCompareView }))
);
const MeetingHistoryView = lazy(() =>
  import('./components/views/MeetingHistoryView').then((m) => ({ default: m.MeetingHistoryView }))
);
const ProfileView = lazy(() =>
  import('./components/views/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const ReportsView = lazy(() =>
  import('./components/views/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const RiskCenterView = lazy(() =>
  import('./components/views/RiskCenterView').then((m) => ({ default: m.RiskCenterView }))
);
const SettingsView = lazy(() =>
  import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const TasksView = lazy(() =>
  import('./components/views/TasksView').then((m) => ({ default: m.TasksView }))
);

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected UI error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-[#090D1A] dark:text-white">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
            <h1 className="text-lg font-bold">Something went wrong</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function EmailVerificationGate() {
  const {
    user,
    verificationCooldown,
    resendVerification,
    refreshVerificationStatus,
    enterDemoMode,
    logout,
  } = useWorkspace();

  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheckVerified = async () => {
    setChecking(true);
    setError(null);
    setNotice(null);
    try {
      const verified = await refreshVerificationStatus();
      if (!verified) {
        setNotice(
          'Your email is still unverified. Click the verification link in your inbox (or spam folder) and then try checking again.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      await resendVerification();
      setNotice(`Verification link re-sent to ${user?.email}. Please check your inbox and spam folder.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 text-slate-900 dark:bg-[#090D1A] dark:text-slate-100">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-[#11182C]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Verify Your Email Address
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Signed in as {user?.email}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          WorkPilot AI protects your Cloud Firestore workspace and live Gemini AI routes by requiring email verification before workspace access is granted.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-cyan-300 bg-cyan-50 px-4 py-3 text-xs font-medium text-cyan-900 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-200"
          >
            {notice}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheckVerified}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors"
          >
            {checking ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{checking ? 'Checking...' : "I've Verified — Enter Workspace"}</span>
          </button>

          <button
            type="button"
            disabled={resending || verificationCooldown > 0}
            onClick={handleResend}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {resending
              ? 'Sending...'
              : verificationCooldown > 0
              ? `Resend in ${verificationCooldown}s`
              : 'Resend Verification Email'}
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
          <button
            type="button"
            onClick={enterDemoMode}
            className="font-medium text-cyan-700 hover:underline dark:text-cyan-400"
          >
            Explore Recruiter Demo Mode Instead
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="font-medium text-slate-600 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

function WorkPilotRouter() {
  const {
    user,
    isDemoMode,
    workspace,
    activeSection,
    authReady,
    workspaceLoading,
    workspaceError,
    retryWorkspaceSync,
    logout,
  } = useWorkspace();

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-900 dark:bg-[#090D1A] dark:text-slate-100">
        <div className="flex items-center gap-3 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-violet-600 dark:text-violet-400" aria-hidden="true" />
          <span>Restoring authenticated session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  if (!isDemoMode && !user.emailVerified) {
    return <EmailVerificationGate />;
  }

  if (workspaceError && !workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-[#090D1A] dark:text-slate-100">
        <div className="max-w-md rounded-xl border border-red-300 bg-white p-6 dark:border-red-900/60 dark:bg-[#11182C]">
          <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <h1 className="text-base font-bold">Workspace Sync Error</h1>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {workspaceError}
          </p>
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={retryWorkspaceSync}
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (workspaceLoading && !workspace) {
    return <WorkspaceShellSkeleton label="Loading your private Cloud Firestore workspace..." />;
  }

  if (!workspace) {
    return <LandingPage />;
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'new-meeting':
        return <MeetingAnalyzerView />;
      case 'meeting-history':
        return <MeetingHistoryView />;
      case 'tasks':
        return <TasksView />;
      case 'risk-center':
        return <RiskCenterView />;
      case 'compare':
        return <MeetingCompareView />;
      case 'email-assistant':
        return <EmailAssistantView />;
      case 'reports':
        return <ReportsView />;
      case 'ai-assistant':
        return <AiAssistantView />;
      case 'activity':
        return <ActivityHistoryView />;
      case 'settings':
        return <SettingsView />;
      case 'profile':
        return <ProfileView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <Suspense fallback={<WorkspaceShellSkeleton label="Loading workspace..." />}>
      <WorkspaceLayout>
        <Suspense fallback={<ViewSkeleton />}>{renderSection()}</Suspense>
      </WorkspaceLayout>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <WorkPilotRouter />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
