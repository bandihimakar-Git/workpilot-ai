import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  KanbanSquare,
  Mail,
  MessageSquareText,
  Moon,
  Play,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  AboutPage,
  ArchitecturePage,
  ContactPage,
  PrivacyPolicyPage,
  type PublicPageId,
} from './public/PublicInfoPages';

type AuthTab = 'login' | 'register' | 'reset';
type DemoPreviewTab = 'analysis' | 'tasks' | 'email' | 'report';

function resolvePublicPageFromHash(hash: string): PublicPageId {
  switch (hash.replace(/^#/, '').toLowerCase()) {
    case 'about':
    case 'developer':
      return 'about';
    case 'architecture':
    case 'technical-architecture':
      return 'architecture';
    case 'privacy':
    case 'privacy-policy':
      return 'privacy';
    case 'contact':
      return 'contact';
    default:
      return 'overview';
  }
}

export function LandingPage() {
  const {
    login,
    loginWithGoogle,
    register,
    sendPasswordReset,
    enterDemoMode,
    pendingAuthTab,
    clearPendingAuthTab,
    theme,
    toggleTheme,
    authLoading,
  } = useWorkspace();

  const [activePage, setActivePage] = useState<PublicPageId>(() =>
    typeof window !== 'undefined' ? resolvePublicPageFromHash(window.location.hash) : 'overview'
  );
  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [demoTab, setDemoTab] = useState<DemoPreviewTab>('analysis');

  // Auth form states
  const [name, setName] = useState('');
  const [role, setRole] = useState('Operations Lead');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studioImgFailed, setStudioImgFailed] = useState(false);

  const navigateToPage = (page: PublicPageId) => {
    setActivePage(page);
    const targetHash = page === 'overview' ? '#top' : `#${page}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToSection = (sectionId: string) => {
    if (activePage !== 'overview') {
      setActivePage('overview');
      window.history.pushState(null, '', `#${sectionId}`);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const el = document.getElementById(sectionId);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        });
      });
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToAuth = (tab: AuthTab) => {
    setAuthTab(tab);
    setAuthError(null);
    setAuthSuccess(null);
    navigateToSection('auth-portal');
  };

  useEffect(() => {
    const handleHashChange = () => {
      const next = resolvePublicPageFromHash(window.location.hash);
      setActivePage(next);
      if (next !== 'overview') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (!pendingAuthTab) return;
    setActivePage('overview');
    setAuthTab(pendingAuthTab);
    setAuthError(null);
    setAuthSuccess(null);
    clearPendingAuthTab();
    requestAnimationFrame(() => {
      const el = document.getElementById('auth-portal');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  }, [pendingAuthTab, clearPendingAuthTab]);

  const isValidEmailInput = (raw: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    const cleanedEmail = email.trim();
    if (!isValidEmailInput(cleanedEmail)) {
      setAuthError('Please enter a valid email address (Gmail and personal emails are supported).');
      return;
    }
    if (!password) {
      setAuthError('Please enter your password.');
      return;
    }
    try {
      await login(cleanedEmail, password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthSuccess(null);
    try {
      await loginWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    const cleanedEmail = email.trim();
    if (name.trim().length < 2) {
      setAuthError('Full name must be at least 2 characters.');
      return;
    }
    if (!isValidEmailInput(cleanedEmail)) {
      setAuthError('Please enter a valid email address (Gmail and personal emails are supported).');
      return;
    }
    if (password.length < 8) {
      setAuthError('Password must be at least 8 characters.');
      return;
    }
    try {
      await register(name, cleanedEmail, password, role);
      setAuthSuccess('Account created! Check your inbox for the verification email.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create account.');
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    const cleanedEmail = email.trim();
    if (!isValidEmailInput(cleanedEmail)) {
      setAuthError('Please enter a valid account email address.');
      return;
    }
    try {
      await sendPasswordReset(cleanedEmail);
      setAuthSuccess(
        'If an account exists for that email, a password reset link has been sent. Check your inbox (and spam folder).'
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090D1A] dark:text-slate-100">
      {/* Top Bar Contract: Brand wordmark — 4 single-line links — 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-slate-50/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090D1A]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 py-3.5 sm:px-6 sm:py-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateToPage('overview');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            WorkPilot AI
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#capabilities"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('capabilities');
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('workflow');
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault();
                navigateToPage('about');
              }}
              aria-current={activePage === 'about' ? 'page' : undefined}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activePage === 'about' ? 'text-slate-900 dark:text-white underline underline-offset-4' : ''
              }`}
            >
              About
            </a>
            <a
              href="#architecture"
              onClick={(e) => {
                e.preventDefault();
                navigateToPage('architecture');
              }}
              aria-current={activePage === 'architecture' ? 'page' : undefined}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activePage === 'architecture' ? 'text-slate-900 dark:text-white underline underline-offset-4' : ''
              }`}
            >
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#11182C] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors md:hidden"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <svg className="h-4 w-4 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg className="h-4 w-4 text-violet-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollToAuth('login')}
              className="min-h-[40px] rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {activePage === 'about' && (
          <AboutPage
            onBackHome={() => navigateToPage('overview')}
            onNavigate={navigateToPage}
            onEnterDemo={enterDemoMode}
            onGoToAuth={(tab) => scrollToAuth(tab)}
          />
        )}
        {activePage === 'architecture' && (
          <ArchitecturePage
            onBackHome={() => navigateToPage('overview')}
            onNavigate={navigateToPage}
            onEnterDemo={enterDemoMode}
            onGoToAuth={(tab) => scrollToAuth(tab)}
          />
        )}
        {activePage === 'privacy' && (
          <PrivacyPolicyPage
            onBackHome={() => navigateToPage('overview')}
            onNavigate={navigateToPage}
            onEnterDemo={enterDemoMode}
            onGoToAuth={(tab) => scrollToAuth(tab)}
          />
        )}
        {activePage === 'contact' && (
          <ContactPage
            onBackHome={() => navigateToPage('overview')}
            onNavigate={navigateToPage}
            onEnterDemo={enterDemoMode}
            onGoToAuth={(tab) => scrollToAuth(tab)}
          />
        )}

        {activePage === 'overview' && (
        <>
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 items-stretch gap-8 sm:gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between min-w-0 lg:col-span-6">
              <div>
                <p className="text-sm font-medium text-cyan-700 dark:text-cyan-400">
                  Intelligent Business Automation
                </p>
                <h1
                  className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.14]"
                  style={{ textWrap: 'balance' }}
                >
                  Turn everyday conversations into intelligent business actions.
                </h1>
                <p className="mt-4 sm:mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  WorkPilot AI transforms raw meeting transcripts into confirmed decisions, owned Kanban tasks, ready-to-review follow-up emails, executive reports, and workspace-grounded answers.
                </p>

                <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={enterDemoMode}
                    className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    Try Live Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToAuth('register')}
                    className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 whitespace-nowrap"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>Server-Side Gemini AI</span>
                  <span aria-hidden="true">·</span>
                  <span>Human-Confirmed Tasks</span>
                  <span aria-hidden="true">·</span>
                  <span>PDF &amp; CSV Reporting</span>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#11182C] dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Toggle light and dark theme"
                >
                  {theme === 'dark' ? (
                    <>
                      <Sun className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_enterprise_workspace_1797343132537.jpg"
                    alt="Executive operations meeting room with slate architectural panels and twilight skyline"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    fetchPriority="high"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[#0F172A] p-8 text-center">
                    <FileText className="h-10 w-10 text-cyan-400" aria-hidden="true" />
                    <p className="mt-3 text-sm font-medium text-slate-200">
                      WorkPilot AI Operations Workspace
                    </p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090D1A]/85 via-[#090D1A]/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                  <p className="text-xs font-medium text-cyan-300">
                    Structured Operational Execution
                  </p>
                  <p className="mt-1 text-sm text-slate-200 max-w-md">
                    Extract owners, deadlines, risks, and decisions from every meeting before work stalls.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento Grid */}
        <section id="capabilities" className="border-t border-slate-200 bg-white py-20 dark:border-slate-800/80 dark:bg-[#0C1222]">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-violet-600 dark:text-violet-400">
                Core Platform Capabilities
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
                One connected system from transcript to executive follow-through.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Feature 01 - Wide */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                      01. Structured Meeting Intelligence
                    </h3>
                    <FileText className="h-5 w-5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Paste raw transcripts or upload TXT files. Gemini extracts executive summaries, participants, confirmed decisions, prioritized action items with owners and deadlines, unresolved questions, and delivery risks. Every extracted item stays editable before you save.
                  </p>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400 sm:grid-cols-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Editable Review</p>
                    <p className="mt-1">Approve or adjust items pre-save</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Risk Flagging</p>
                    <p className="mt-1">Severity-rated blockers &amp; open items</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Zero Duplicates</p>
                    <p className="mt-1">Idempotent task conversion</p>
                  </div>
                </div>
              </div>

              {/* Visual Studio Card */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800 lg:col-span-5">
                {!studioImgFailed ? (
                  <img
                    src="/src/assets/images/feature_meeting_studio_1797343131883.jpg"
                    alt="Minimalist conference desk with studio microphone and laptop"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    onError={() => setStudioImgFailed(true)}
                    className="h-full min-h-[240px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[240px] items-center justify-center bg-[#11182C] p-6 text-slate-300">
                    Meeting Studio Capture
                  </div>
                )}
              </div>

              {/* Feature 02 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                    02. Kanban Task Execution
                  </h3>
                  <KanbanSquare className="h-5 w-5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Manage To Do, In Progress, and Completed work across Kanban columns or searchable tables. Convert approved meeting actions into tracked tasks without duplicates.
                </p>
              </div>

              {/* Feature 03 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                    03. Follow-Up Email Drafting
                  </h3>
                  <Mail className="h-5 w-5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Generate tailored follow-up drafts directly from saved meetings. Edit subject lines, recipients, and prose, then copy or download—keeping final send control in your hands.
                </p>
              </div>

              {/* Feature 04 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                    04. Reports &amp; Grounded Q&amp;A
                  </h3>
                  <MessageSquareText className="h-5 w-5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Export meeting, task progress, and weekly summaries to PDF or CSV, and query your own workspace records with explicit source citations and missing-data alerts.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="mx-auto max-w-7xl px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-cyan-700 dark:text-cyan-400">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
              Three deliberate steps from raw notes to verified execution.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
              <p className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-400">Step 01</p>
              <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
                Capture &amp; Extract
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Upload a `.txt` transcript or paste meeting notes. Server-side Gemini AI structures decisions, owners, deadlines, and risks.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
              <p className="font-mono text-xs font-semibold text-violet-600 dark:text-violet-400">Step 02</p>
              <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
                Confirm &amp; Convert
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Review and edit extracted fields, save the meeting record, and promote approved action items onto your Kanban task board.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
              <p className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-400">Step 03</p>
              <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
                Communicate &amp; Report
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Draft follow-up emails, export PDF or CSV progress reports, and ask the AI Assistant questions grounded strictly in your workspace.
              </p>
            </div>
          </div>
        </section>

        {/* Business Benefits */}
        <section id="benefits" className="border-t border-slate-200 bg-white py-20 dark:border-slate-800/80 dark:bg-[#0C1222]">
          <div className="mx-auto max-w-7xl px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-violet-600 dark:text-violet-400">
                  Business Benefits
                </p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
                  Built for accountability, data isolation, and operational clarity.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  WorkPilot AI keeps humans in the approval loop—preventing unverified AI writes, duplicate tasks, or fabricated metrics.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
                {[
                  {
                    title: 'Zero Lost Action Items',
                    body: 'Every decision and commitment is tied to a specific owner, deadline, and source meeting record.',
                  },
                  {
                    title: 'Strict Workspace Isolation',
                    body: 'Live AI queries and workspace records are scoped strictly to the authenticated user session.',
                  },
                  {
                    title: 'Honest Grounded AI',
                    body: 'The Workspace Assistant cites matching meetings and tasks and explicitly flags missing information.',
                  },
                  {
                    title: 'Human-Verified Sending',
                    body: 'Follow-up emails are drafted for editing and export without claiming automatic external delivery.',
                  },
                ].map((benefit) => (
                  <div
                    key={benefit.title}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#11182C]"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {benefit.title}
                      </h3>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {benefit.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Demo Preview */}
        <section id="interactive-demo" className="mx-auto max-w-7xl px-6 py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-cyan-700 dark:text-cyan-400">
                Interactive Preview
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Explore a sample workflow before signing in.
              </h2>
            </div>
            <button
              type="button"
              onClick={enterDemoMode}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Try Live Demo Workspace
            </button>
          </div>

          <div className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#11182C]">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              {[
                { id: 'analysis', label: 'Meeting Analysis' },
                { id: 'tasks', label: 'Kanban Tasks' },
                { id: 'email', label: 'Email Draft' },
                { id: 'report', label: 'Executive Report' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDemoTab(tab.id as DemoPreviewTab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    demoTab === tab.id
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">
                Sample Data · Demo Mode
              </span>
            </div>

            <div className="p-6">
              {demoTab === 'analysis' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Sample Meeting · Q4 Logistics Automation &amp; Carrier API Rollout
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      Leadership reviewed staging load-test results for the carrier rate-shopping API and approved transitioning regional freight routing to the automated webhook pipeline on January 4, subject to finance unit-cost tracking verification.
                    </p>
                    <p className="mt-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Confirmed Decisions
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      <li>• Cut over regional freight routing to automated webhook pipeline on Jan 4.</li>
                      <li>• Retain legacy EDI fallback in shadow mode for 14 days post-cutover.</li>
                    </ul>
                  </div>
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Extracted Action Items
                    </p>
                    {[
                      {
                        title: 'Enable unit-cost variance telemetry in carrier webhook payload',
                        owner: 'Priya Nair',
                        deadline: '2026-12-18',
                        priority: 'High',
                      },
                      {
                        title: 'Finalize carrier SLA addendum with legal counsel',
                        owner: 'Marcus Chen',
                        deadline: '2026-12-20',
                        priority: 'Urgent',
                      },
                    ].map((item) => (
                      <div
                        key={item.title}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A]"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{item.title}</p>
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{item.owner}</span>
                          <span aria-hidden="true">·</span>
                          <span>Due {item.deadline}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400 font-medium">{item.priority}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {demoTab === 'tasks' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {[
                    {
                      col: 'To Do',
                      items: ['Finalize carrier SLA addendum with legal counsel', 'Compile Q4 audit log bundle'],
                    },
                    {
                      col: 'In Progress',
                      items: ['Enable unit-cost variance telemetry', 'Revoke stale contractor tokens lacking MFA'],
                    },
                    {
                      col: 'Completed',
                      items: ['Publish Q1 engineering role requisitions', 'Verify EDI shadow-mode alerts'],
                    },
                  ].map((col) => (
                    <div
                      key={col.col}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A]"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <span>{col.col}</span>
                        <span className="font-mono tabular-nums text-slate-500">{col.items.length}</span>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        {col.items.map((title) => (
                          <div
                            key={title}
                            className="rounded-md border border-slate-200 bg-white p-3 text-xs font-medium text-slate-800 dark:border-slate-800 dark:bg-[#11182C] dark:text-slate-200"
                          >
                            {title}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {demoTab === 'email' && (
                <div className="space-y-3 text-sm">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Subject: <span className="font-semibold text-slate-900 dark:text-white">Follow-up &amp; Action Plan: Q4 Logistics Automation Carrier API Rollout</span>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-sans text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-300">
{`Hi Team,

Thank you for aligning on the Carrier API rollout readiness during our December 12 review. Below is the confirmed decision summary and owner commitments:

• Transition regional freight routing to the automated webhook pipeline on January 4.
• Priya Nair — Enable unit-cost variance telemetry in carrier webhook payload (Due: 2026-12-18)
• Marcus Chen — Finalize carrier SLA addendum with legal counsel (Due: 2026-12-20)

Draft prepared for review and export. WorkPilot AI never sends emails without your explicit action.`}
                  </pre>
                </div>
              )}

              {demoTab === 'report' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  {[
                    { label: 'Meetings Analyzed', value: '4' },
                    { label: 'Total Tracked Tasks', value: '8' },
                    { label: 'Completion Rate', value: '25%' },
                    { label: 'High/Urgent Open', value: '5' },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A]"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Authentication & Workspace Entry */}
        <section id="auth-portal" className="border-t border-slate-200 bg-white py-20 dark:border-slate-800/80 dark:bg-[#0C1222]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Protected Workspace Access</span>
              </div>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Sign in to your private workspace or launch Demo Mode.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Live Gemini AI features require a verified Firebase Authentication account so workspace transcripts, tasks, and API usage remain strictly isolated under your unique user ID.
              </p>

              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#11182C]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Evaluating as a Recruiter or Reviewer?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Demo Mode loads realistic fictional enterprise data in an isolated browser sandbox—it does not create a Firebase account or touch real user records.
                </p>
                <button
                  type="button"
                  onClick={enterDemoMode}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Try Live Demo
                </button>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-7">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-8 dark:border-slate-800 dark:bg-[#11182C]">
                <div
                  role="tablist"
                  aria-label="Account access options"
                  className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2 border-b border-slate-200 pb-4 dark:border-slate-800"
                >
                  {[
                    { id: 'login', label: 'Sign In', shortLabel: 'Sign In' },
                    { id: 'register', label: 'Create Account', shortLabel: 'Register' },
                    { id: 'reset', label: 'Reset Password', shortLabel: 'Reset' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={authTab === tab.id}
                      onClick={() => {
                        setAuthTab(tab.id as AuthTab);
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className={`min-h-[40px] rounded-md px-2 sm:px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        authTab === tab.id
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="sm:hidden">{tab.shortLabel}</span>
                      <span className="hidden sm:inline">{tab.label}</span>
                    </button>
                  ))}
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {authError}
                  </div>
                )}

                {authSuccess && (
                  <div
                    role="status"
                    className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    {authSuccess}
                  </div>
                )}

                {authTab === 'login' && (
                  <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Email Address
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('reset');
                            setAuthError(null);
                            setAuthSuccess(null);
                          }}
                          className="text-xs font-medium text-violet-700 hover:underline dark:text-violet-400"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <input
                        id="login-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="min-h-[44px] w-full rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors"
                    >
                      {authLoading ? 'Signing In...' : 'Sign In to Workspace'}
                    </button>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={handleGoogleSignIn}
                        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                        <span>Continue with Google</span>
                      </button>
                    </div>
                  </form>
                )}

                {authTab === 'register' && (
                  <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Full Name
                        </label>
                        <input
                          id="reg-name"
                          type="text"
                          autoComplete="name"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Jordan Rivera"
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Role / Title
                        </label>
                        <input
                          id="reg-role"
                          type="text"
                          autoComplete="organization-title"
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          placeholder="Operations Lead"
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Email Address
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Password (minimum 8 characters)
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a strong password"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="min-h-[44px] w-full rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors"
                    >
                      {authLoading ? 'Creating Account...' : 'Create Account & Send Verification'}
                    </button>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={handleGoogleSignIn}
                        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                        <span>Sign Up with Google</span>
                      </button>
                    </div>
                  </form>
                )}

                {authTab === 'reset' && (
                  <form onSubmit={handleRequestReset} className="mt-6 space-y-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Enter your account email address and Firebase will send a secure password reset link directly to your inbox.
                    </p>
                    <div>
                      <label htmlFor="reset-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Account Email
                      </label>
                      <input
                        id="reset-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="min-h-[44px] w-full rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors"
                    >
                      {authLoading ? 'Sending Reset Email...' : 'Send Password Reset Email'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
        </>
        )}
      </main>

      {/* Quiet Enterprise Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-12 dark:border-slate-800 dark:bg-[#090D1A]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                WorkPilot AI · MeetSync AI
              </p>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Turn everyday conversations into intelligent business actions. Independent student portfolio project built by Bandi Himakar using AI-assisted development tools.
              </p>
            </div>

            <div className="lg:col-span-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Product</p>
              <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <a
                    href="#capabilities"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSection('capabilities');
                    }}
                    className="hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    Capabilities
                  </a>
                </li>
                <li>
                  <a
                    href="#workflow"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSection('workflow');
                    }}
                    className="hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    How It Works
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={enterDemoMode}
                    className="hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    Try Live Demo
                  </button>
                </li>
                <li>
                  <a
                    href="#auth-portal"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToAuth('login');
                    }}
                    className="hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    Sign In
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-4">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Project Info</p>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <a
                    href="#about"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPage('about');
                    }}
                    aria-current={activePage === 'about' ? 'page' : undefined}
                    className={`hover:text-slate-900 dark:hover:text-white transition-colors ${
                      activePage === 'about' ? 'font-semibold text-violet-700 dark:text-violet-400' : ''
                    }`}
                  >
                    About
                  </a>
                </li>
                <li>
                  <a
                    href="#architecture"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPage('architecture');
                    }}
                    aria-current={activePage === 'architecture' ? 'page' : undefined}
                    className={`hover:text-slate-900 dark:hover:text-white transition-colors ${
                      activePage === 'architecture' ? 'font-semibold text-violet-700 dark:text-violet-400' : ''
                    }`}
                  >
                    Technical Architecture
                  </a>
                </li>
                <li>
                  <a
                    href="#privacy"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPage('privacy');
                    }}
                    aria-current={activePage === 'privacy' ? 'page' : undefined}
                    className={`hover:text-slate-900 dark:hover:text-white transition-colors ${
                      activePage === 'privacy' ? 'font-semibold text-violet-700 dark:text-violet-400' : ''
                    }`}
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="#contact"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPage('contact');
                    }}
                    aria-current={activePage === 'contact' ? 'page' : undefined}
                    className={`hover:text-slate-900 dark:hover:text-white transition-colors ${
                      activePage === 'contact' ? 'font-semibold text-violet-700 dark:text-violet-400' : ''
                    }`}
                  >
                    Contact
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:border-slate-800 dark:text-slate-400">
            <p>MeetSync AI · Student Portfolio Prototype · Not for confidential or regulated data.</p>
            <p>Built by Bandi Himakar</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
