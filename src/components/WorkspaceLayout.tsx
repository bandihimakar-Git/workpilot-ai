import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  ChevronDown,
  FilePlus2,
  FileText,
  GitCompareArrows,
  History,
  KanbanSquare,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  UserCircle,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { WorkspaceSection } from '../types/workpilot';

interface NavItem {
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'new-meeting', label: 'New Meeting', icon: FilePlus2 },
      { id: 'meeting-history', label: 'Meeting History', icon: History },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { id: 'tasks', label: 'Task Manager', icon: KanbanSquare },
      { id: 'risk-center', label: 'Risk Center', icon: ShieldAlert },
      { id: 'compare', label: 'Compare Meetings', icon: GitCompareArrows },
      { id: 'reports', label: 'Reports', icon: FileText },
      { id: 'email-assistant', label: 'Email Assistant', icon: Mail },
      { id: 'ai-assistant', label: 'AI Assistant', icon: Bot },
      { id: 'activity', label: 'Activity History', icon: Activity },
    ],
  },
  {
    title: 'Account',
    items: [
      { id: 'settings', label: 'Settings', icon: Settings },
      { id: 'profile', label: 'My Profile', icon: UserCircle },
    ],
  },
];

const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

const SECTION_LABELS: Record<WorkspaceSection, string> = {
  dashboard: 'Dashboard',
  analytics: 'Business Analytics',
  'new-meeting': 'Start New Meeting',
  'meeting-history': 'Meeting History',
  tasks: 'Task Manager',
  'risk-center': 'AI Risk Center',
  compare: 'Compare Meetings',
  'email-assistant': 'Email Assistant',
  reports: 'Reports & Exports',
  'ai-assistant': 'AI Assistant',
  activity: 'Activity History',
  settings: 'Settings',
  profile: 'My Profile',
};

const STREAM_COLORS = ['bg-violet-500', 'bg-cyan-500', 'bg-emerald-500'];

export function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const {
    user,
    workspace,
    isDemoMode,
    activeSection,
    setActiveSection,
    openMeetingInHistory,
    theme,
    toggleTheme,
    exitDemoToAuth,
    logout,
    workspaceError,
    retryWorkspaceSync,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const userInitials = useMemo(() => {
    const label = user?.name || user?.email || 'U';
    return label
      .split(/\s+/)
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }, [user?.name, user?.email]);

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      label: string;
      kind: string;
      section: WorkspaceSection;
      meetingId?: string;
    }> = [];

    for (const nav of ALL_NAV_ITEMS) {
      if (nav.label.toLowerCase().includes(q)) {
        results.push({ id: `nav-${nav.id}`, label: nav.label, kind: 'View', section: nav.id });
      }
    }
    for (const m of workspace?.meetings ?? []) {
      if (m.title.toLowerCase().includes(q)) {
        results.push({
          id: `mtg-${m.id}`,
          label: m.title,
          kind: 'Meeting',
          section: 'meeting-history',
          meetingId: m.id,
        });
      }
    }
    for (const t of workspace?.tasks ?? []) {
      if (t.title.toLowerCase().includes(q)) {
        results.push({ id: `tsk-${t.id}`, label: t.title, kind: 'Task', section: 'tasks' });
      }
    }
    return results.slice(0, 6);
  }, [quickQuery, workspace?.meetings, workspace?.tasks]);

  const recentMeetings = useMemo(
    () => (workspace?.meetings ?? []).slice(0, 3),
    [workspace?.meetings]
  );

  const handleSelectNav = (id: WorkspaceSection, meetingId?: string) => {
    if (meetingId && id === 'meeting-history') {
      openMeetingInHistory(meetingId);
    } else {
      setActiveSection(id);
    }
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    setQuickQuery('');
  };

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#0D1326]">
      {/* Pinned Brand & Search */}
      <div className="shrink-0 space-y-4 px-4 pt-5 pb-3">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
              <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
            </svg>
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            WorkPilot AI
          </span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Quick search..."
            aria-label="Quick search views, meetings, and tasks"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-100"
          />
          {quickResults.length > 0 && (
            <div className="absolute left-0 right-0 top-10 z-30 rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#11182C]">
              {quickResults.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => handleSelectNav(res.section, res.meetingId)}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <span className="truncate text-slate-800 dark:text-slate-100">{res.label}</span>
                  <span className="shrink-0 text-[11px] font-medium text-violet-600 dark:text-violet-400">
                    {res.kind}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Navigation Region */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
        <nav aria-label="Workspace navigation" className="space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 sm:py-2 text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                        active
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#141D35] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Recent Meetings */}
        <div className="border-t border-slate-200 pt-4 dark:border-slate-800/90">
          <div className="flex items-center justify-between px-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Recent Meetings</span>
            <button
              type="button"
              onClick={() => handleSelectNav('new-meeting')}
              className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-[#141D35] dark:hover:text-white"
              aria-label="Start new meeting"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 space-y-1">
            {recentMeetings.length === 0 ? (
              <p className="px-2.5 text-[11px] text-slate-400 dark:text-slate-500">
                No saved meetings yet
              </p>
            ) : (
              recentMeetings.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectNav('meeting-history', m.id)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#141D35] dark:hover:text-white"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-sm ${STREAM_COLORS[idx % STREAM_COLORS.length]}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{m.title}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Pinned Account & Logout Footer */}
      <div className="shrink-0 border-t border-slate-200 p-3 dark:border-slate-800/90 space-y-2 bg-slate-50/70 dark:bg-[#0B1020]">
        <button
          type="button"
          onClick={() => handleSelectNav('profile')}
          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-slate-200/60 dark:hover:bg-[#141D35] transition-colors"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600/90 text-xs font-bold text-white">
            {userInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {user?.name || 'Workspace Member'}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {isDemoMode ? 'Demo Mode – Sample Data' : user?.email}
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleLogout()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60 dark:border-slate-800 dark:bg-[#11182C] dark:text-slate-200 dark:hover:border-red-900/70 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition-colors whitespace-nowrap"
        >
          {signingOut ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{signingOut ? 'Logging out...' : isDemoMode ? 'Exit Demo' : 'Log out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-slate-50 text-slate-900 dark:bg-[#090D1A] dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-violet-600 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3.5 z-20 flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 bg-white/95 px-3.5 py-2.5 sm:px-5 sm:py-3 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0D1326]/95">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-[#141D35] lg:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate max-w-[160px]">
                  {workspace?.settings.organizationName || 'WorkPilot Workspace'}
                </span>
                <span aria-hidden="true">/</span>
                <span className="truncate">{SECTION_LABELS[activeSection]}</span>
              </div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {SECTION_LABELS[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('new-meeting')}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-200 dark:hover:bg-[#17203A] transition-colors whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
              <span>Analyze Meeting</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-200 dark:hover:bg-[#17203A] transition-colors whitespace-nowrap shrink-0"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-cyan-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-violet-600" aria-hidden="true" />
              )}
              <span className="hidden xl:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('settings')}
              className={`hidden sm:inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'settings'
                  ? 'border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-200 dark:hover:bg-[#17203A]'
              }`}
              aria-label="Open Settings"
              title="Settings"
              aria-current={activeSection === 'settings' ? 'page' : undefined}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('ai-assistant')}
              aria-label="Open AI Assistant"
              className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Ask AI</span>
            </button>

            {/* Always-accessible Logout button */}
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleLogout()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-200 dark:hover:border-red-900/70 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{signingOut ? 'Signing out...' : isDemoMode ? 'Exit Demo' : 'Logout'}</span>
            </button>

            {/* Account Dropdown */}
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                aria-label="Open account menu"
                className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1 pr-1.5 sm:pr-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-200 dark:hover:bg-[#17203A] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-violet-600 text-[11px] font-bold text-white">
                  {userInitials}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-11 z-40 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#11182C]"
                >
                  <div className="border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {user?.name || 'Workspace Member'}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {isDemoMode ? 'Demo Mode – Sample Data' : user?.email}
                    </p>
                  </div>
                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectNav('profile')}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#17203A]"
                    >
                      <UserCircle className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      <span>My Profile</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectNav('settings')}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#17203A]"
                    >
                      <Settings className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      <span>Settings</span>
                    </button>
                  </div>
                  <div className="border-t border-slate-200 pt-1 dark:border-slate-800">
                    <button
                      type="button"
                      role="menuitem"
                      disabled={signingOut}
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>{signingOut ? 'Logging out...' : isDemoMode ? 'Exit Demo Mode' : 'Log out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Demo Mode – Sample Data Persistent Banner */}
        {isDemoMode && (
          <div
            role="status"
            aria-label="Demo Mode active"
            className="border-b border-cyan-300 bg-cyan-50 px-3.5 py-2.5 text-xs text-cyan-950 sm:px-5 dark:border-cyan-800/70 dark:bg-[#0D1A2E] dark:text-cyan-100"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <span className="font-bold tracking-tight text-cyan-900 dark:text-cyan-300">
                  Demo Mode – Sample Data
                </span>
                <span className="hidden md:inline text-cyan-800 dark:text-cyan-200/85">
                  {' '}· Interactive synthetic workspace using precomputed sample AI results (no live Gemini API calls or Firebase reads/writes).
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void exitDemoToAuth('register')}
                  className="inline-flex min-h-[32px] items-center rounded-md bg-violet-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
                >
                  Create Free Account
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex min-h-[32px] items-center rounded-md border border-cyan-400 bg-white px-3 py-1 text-[11px] font-semibold text-cyan-900 hover:bg-cyan-100 dark:border-cyan-700 dark:bg-[#090D1A] dark:text-cyan-200 dark:hover:bg-cyan-950/60 transition-colors whitespace-nowrap"
                >
                  Exit Demo
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Firestore Sync Error Banner */}
        {!isDemoMode && workspaceError && (
          <div className="border-b border-red-200 bg-red-50 px-5 py-2.5 text-xs text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>{workspaceError}</p>
              <button
                type="button"
                onClick={retryWorkspaceSync}
                className="font-semibold underline hover:no-underline whitespace-nowrap"
              >
                Retry Sync
              </button>
            </div>
          </div>
        )}

        {/* Active View Viewport */}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 overflow-x-clip p-4 pb-24 sm:p-6 lg:pb-6 focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Quick Navigation */}
      <nav
        aria-label="Quick mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800/90 dark:bg-[#0D1326]/95 lg:hidden"
      >
        <div className="grid grid-cols-5">
          {[
            { id: 'dashboard' as WorkspaceSection, label: 'Home', icon: LayoutDashboard },
            { id: 'new-meeting' as WorkspaceSection, label: 'New', icon: FilePlus2 },
            { id: 'meeting-history' as WorkspaceSection, label: 'History', icon: History },
            { id: 'tasks' as WorkspaceSection, label: 'Tasks', icon: KanbanSquare },
            { id: 'settings' as WorkspaceSection, label: 'Settings', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-violet-600 dark:text-violet-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
