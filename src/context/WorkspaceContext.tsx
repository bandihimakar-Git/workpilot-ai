import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  DEMO_USER,
  createInitialDemoWorkspace,
  demoAnalyzeTranscript,
  demoAnswerAssistant,
  demoDraftEmail,
  demoGenerateReport,
} from '../data/demoWorkspace';
import { aiApi, normalizeTranscriptForMatch } from '../lib/api';
import {
  auth,
  formatReadableFirestoreError,
  googleProvider,
  mapFirebaseAuthError,
} from '../lib/firebase';
import {
  DEFAULT_MEETINGS_PAGE_SIZE,
  MAX_MEETINGS_FETCH_LIMIT,
  appendActivityDoc,
  convertMeetingTasksBatch,
  createTaskDoc,
  deleteEmailDoc,
  deleteMeetingDoc,
  deleteReportDoc,
  deleteTaskDoc,
  ensureUserProfileAndSettings,
  saveEmailDoc,
  saveMeetingDoc,
  saveReportDoc,
  subscribeWorkspace,
  updateEmailDoc,
  updateMeetingDoc,
  updateProfileAndSettingsDocs,
  updateTaskDoc,
} from '../lib/firestoreWorkspace';
import type {
  AssistantCitation,
  EmailDraftRecord,
  EmailTone,
  MeetingRecord,
  ReportMetricsSnapshot,
  ReportRecord,
  ReportType,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  ThemeMode,
  UserProfile,
  WorkspaceData,
  WorkspaceSection,
  WorkspaceSettings,
} from '../types/workpilot';

interface AnalysisDraft {
  suggestedTitle?: string;
  summary: string;
  participants: string[];
  topics: string[];
  decisions: string[];
  actionItems: MeetingRecord['actionItems'];
  unresolvedQuestions: string[];
  risks: MeetingRecord['risks'];
  followUpActions: string[];
  intelligenceScore?: MeetingRecord['intelligenceScore'];
}

interface WorkspaceContextValue {
  user: UserProfile | null;
  isDemoMode: boolean;
  workspace: WorkspaceData | null;
  activeSection: WorkspaceSection;
  setActiveSection: (section: WorkspaceSection) => void;
  selectedMeetingId: string | null;
  setSelectedMeetingId: (meetingId: string | null) => void;
  openMeetingInHistory: (meetingId: string) => void;
  emailTargetMeetingId: string | null;
  setEmailTargetMeetingId: (meetingId: string | null) => void;
  openEmailGeneratorForMeeting: (meetingId: string) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  authReady: boolean;
  authLoading: boolean;
  workspaceLoading: boolean;
  meetingsLoading: boolean;
  meetingsHasMore: boolean;
  loadingMoreMeetings: boolean;
  loadMoreMeetings: () => void;
  meetingsError: string | null;
  workspaceError: string | null;
  verificationCooldown: number;
  retryWorkspaceSync: () => void;
  findSavedMeetingByTranscript: (transcript: string) => MeetingRecord | null;

  // Auth actions
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (name: string, email: string, password: string, role?: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  resendVerification: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoToAuth: (tab: 'login' | 'register') => Promise<void>;
  pendingAuthTab: 'login' | 'register' | null;
  clearPendingAuthTab: () => void;
  logout: () => Promise<void>;

  // Workspace mutations
  updateSettings: (payload: Partial<WorkspaceSettings> & { displayName?: string; role?: string }) => Promise<void>;
  analyzeMeeting: (payload: {
    title: string;
    date: string;
    department: string;
    transcript: string;
    presetId?: string;
    forceDemo?: boolean;
  }) => Promise<AnalysisDraft>;
  transcribeAudio: (audioBase64: string, mimeType: string) => Promise<string>;
  saveMeeting: (
    payload: Omit<MeetingRecord, 'id' | 'createdAt' | 'updatedAt'>,
    explicitId?: string
  ) => Promise<MeetingRecord>;
  updateMeeting: (id: string, payload: Partial<MeetingRecord>) => Promise<MeetingRecord>;
  deleteMeeting: (id: string) => Promise<void>;
  convertMeetingTasks: (meetingId: string) => Promise<{ createdCount: number; skippedDuplicates: number }>;

  createTask: (payload: {
    title: string;
    description: string;
    owner: string;
    deadline: string;
    priority: TaskPriority;
    status: TaskStatus;
    goalLabel?: string;
    tags?: string[];
    subtasks?: TaskRecord['subtasks'];
  }) => Promise<TaskRecord>;
  updateTask: (id: string, payload: Partial<TaskRecord>) => Promise<TaskRecord>;
  deleteTask: (id: string) => Promise<void>;

  generateEmailDraft: (
    meetingId: string,
    tone: EmailTone,
    recipientContext: string
  ) => Promise<{ subject: string; recipients: string; body: string }>;
  saveEmailDraft: (payload: {
    meetingId: string;
    meetingTitle: string;
    subject: string;
    recipients: string;
    tone: EmailTone;
    body: string;
  }) => Promise<EmailDraftRecord>;
  updateEmailDraft: (id: string, payload: Partial<EmailDraftRecord>) => Promise<EmailDraftRecord>;
  deleteEmailDraft: (id: string) => Promise<void>;

  generateReport: (type: ReportType, meetingId?: string) => Promise<ReportRecord>;
  deleteReport: (id: string) => Promise<void>;

  askAssistant: (
    question: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ) => Promise<{ answer: string; citations: AssistantCitation[]; missingInfo: string[] }>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const EMPTY_WORKSPACE: WorkspaceData = {
  meetings: [],
  tasks: [],
  emailDrafts: [],
  reports: [],
  activityLogs: [],
  settings: {
    theme: 'dark',
    defaultEmailTone: 'executive',
    organizationName: 'My Workspace',
  },
};

function normalizeTitle(v: string): string {
  return v.trim().toLowerCase().replace(/\s+/g, ' ');
}

function computeWorkspaceMetrics(ws: WorkspaceData): ReportMetricsSnapshot {
  const totalTasks = ws.tasks.length;
  const todoTasks = ws.tasks.filter((t) => t.status === 'todo').length;
  const inProgressTasks = ws.tasks.filter((t) => t.status === 'in_progress').length;
  const completedTasks = ws.tasks.filter((t) => t.status === 'completed').length;
  const highPriorityOpen = ws.tasks.filter(
    (t) => t.status !== 'completed' && (t.priority === 'high' || t.priority === 'urgent')
  ).length;
  return {
    totalMeetings: ws.meetings.length,
    totalTasks,
    todoTasks,
    inProgressTasks,
    completedTasks,
    completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    highPriorityOpen,
    emailDraftsCount: ws.emailDrafts.length,
  };
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [pendingAuthTab, setPendingAuthTab] = useState<'login' | 'register' | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('dashboard');
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [emailTargetMeetingId, setEmailTargetMeetingId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [meetingsLoading, setMeetingsLoading] = useState(false);
  const [meetingsHasMore, setMeetingsHasMore] = useState(false);
  const [loadingMoreMeetings, setLoadingMoreMeetings] = useState(false);
  const [meetingsLimit, setMeetingsLimit] = useState(DEFAULT_MEETINGS_PAGE_SIZE);
  const [meetingsError, setMeetingsError] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [verificationCooldown, setVerificationCooldown] = useState(0);
  const [syncEpoch, setSyncEpoch] = useState(0);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('workpilot_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'dark';
  });

  const isDemoModeRef = useRef(false);
  const registeringRef = useRef(false);
  const themeRef = useRef<ThemeMode>(theme);
  const pendingSignupRef = useRef<{ name?: string; role?: string } | null>(null);
  const workspaceUnsubRef = useRef<(() => void) | null>(null);
  const syncTimeoutRef = useRef<number | null>(null);
  const meetingsLimitRef = useRef<number>(DEFAULT_MEETINGS_PAGE_SIZE);

  useEffect(() => {
    meetingsLimitRef.current = meetingsLimit;
  }, [meetingsLimit]);

  useEffect(() => {
    isDemoModeRef.current = isDemoMode;
  }, [isDemoMode]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('workpilot_theme', theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Verification email cooldown countdown
  useEffect(() => {
    if (verificationCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setVerificationCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verificationCooldown]);

  const stopWorkspaceSubscription = useCallback(() => {
    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    if (workspaceUnsubRef.current) {
      workspaceUnsubRef.current();
      workspaceUnsubRef.current = null;
    }
  }, []);

  const hydrateAuthenticatedUser = useCallback(
    async (fbUser: FirebaseUser) => {
      stopWorkspaceSubscription();
      setWorkspaceError(null);

      try {
        if (!fbUser.emailVerified) {
          setIsDemoMode(false);
          setUser({
            id: fbUser.uid,
            email: fbUser.email || '',
            name:
              pendingSignupRef.current?.name ||
              fbUser.displayName ||
              fbUser.email?.split('@')[0] ||
              'Workspace Member',
            role: pendingSignupRef.current?.role || 'Operations Lead',
            emailVerified: false,
            createdAt: new Date().toISOString(),
          });
          setWorkspace(null);
          setWorkspaceLoading(false);
          setMeetingsLoading(false);
          setMeetingsError(null);
          setAuthReady(true);
          return;
        }

        // Ensure a fresh Firebase ID token is attached before Firestore evaluates security rules
        await fbUser.getIdToken();

        const signupHints = pendingSignupRef.current || undefined;
        pendingSignupRef.current = null;

        const { profile, settings } = await ensureUserProfileAndSettings(fbUser, {
          name: signupHints?.name,
          role: signupHints?.role,
          theme: themeRef.current,
        });

        setIsDemoMode(false);
        setUser({ ...profile, emailVerified: fbUser.emailVerified });
        if (settings.theme) {
          setThemeState(settings.theme);
        }
        setAuthReady(true);

        // Initialize empty workspace container before live snapshot populates
        setWorkspace((prev) => prev || { ...EMPTY_WORKSPACE, settings });
        setWorkspaceLoading(true);
        setMeetingsLoading(true);
        setMeetingsError(null);

        // Safety timeout so loading screens never hang indefinitely on slow networks
        syncTimeoutRef.current = window.setTimeout(() => {
          setWorkspaceLoading((loading) => {
            if (loading) {
              setWorkspaceError(
                'Loading your workspace from Cloud Firestore is taking longer than expected. Check your connection and retry.'
              );
            }
            return false;
          });
          setMeetingsLoading(false);
          setLoadingMoreMeetings(false);
        }, 12_000);

        workspaceUnsubRef.current = subscribeWorkspace(
          fbUser.uid,
          {
            onProfileUpdate: (partial) => {
              setUser((prev) => (prev ? { ...prev, ...partial } : prev));
            },
            onWorkspaceUpdate: (updater) => {
              setWorkspace((prev) => updater(prev || { ...EMPTY_WORKSPACE, settings }));
            },
            onMeetingsReady: (hasMore) => {
              setMeetingsHasMore(hasMore);
              setMeetingsLoading(false);
              setLoadingMoreMeetings(false);
              setMeetingsError(null);
            },
            onMeetingsError: (err) => {
              setMeetingsError(formatReadableFirestoreError(err));
              setMeetingsLoading(false);
              setLoadingMoreMeetings(false);
            },
            onReady: () => {
              if (syncTimeoutRef.current !== null) {
                window.clearTimeout(syncTimeoutRef.current);
                syncTimeoutRef.current = null;
              }
              setWorkspaceLoading(false);
              setMeetingsLoading(false);
              setLoadingMoreMeetings(false);
              setWorkspaceError(null);
            },
            onError: (err) => {
              if (syncTimeoutRef.current !== null) {
                window.clearTimeout(syncTimeoutRef.current);
                syncTimeoutRef.current = null;
              }
              setWorkspaceError(formatReadableFirestoreError(err));
              setWorkspaceLoading(false);
              setLoadingMoreMeetings(false);
            },
          },
          { meetingsLimit: meetingsLimitRef.current }
        );
      } catch (err) {
        // Never leave auth/workspace in an infinite loading state if Firestore fails
        setUser({
          id: fbUser.uid,
          email: fbUser.email || '',
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Workspace Member',
          role: 'Operations Lead',
          emailVerified: fbUser.emailVerified,
          createdAt: new Date().toISOString(),
        });
        const readable = formatReadableFirestoreError(err);
        setWorkspaceError(readable);
        setMeetingsError(readable);
        setWorkspaceLoading(false);
        setMeetingsLoading(false);
        setAuthReady(true);
      }
    },
    [stopWorkspaceSubscription]
  );

  // Persistent Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (fbUser) => {
        if (isDemoModeRef.current && !fbUser) {
          setAuthReady(true);
          return;
        }
        if (!fbUser) {
          stopWorkspaceSubscription();
          pendingSignupRef.current = null;
          setUser(null);
          setWorkspace(null);
          setSelectedMeetingId(null);
          setEmailTargetMeetingId(null);
          setVerificationCooldown(0);
          setMeetingsLimit(DEFAULT_MEETINGS_PAGE_SIZE);
          setMeetingsHasMore(false);
          setLoadingMoreMeetings(false);
          setWorkspaceLoading(false);
          setMeetingsLoading(false);
          setMeetingsError(null);
          setWorkspaceError(null);
          setAuthReady(true);
          return;
        }
        if (registeringRef.current) {
          return;
        }
        void hydrateAuthenticatedUser(fbUser);
      },
      (err) => {
        console.error('Auth state listener encountered an error.');
        setWorkspaceError(mapFirebaseAuthError(err));
        setWorkspaceLoading(false);
        setAuthReady(true);
      }
    );

    return () => {
      unsubscribe();
      stopWorkspaceSubscription();
    };
  }, [hydrateAuthenticatedUser, stopWorkspaceSubscription, syncEpoch]);

  const loadMoreMeetings = useCallback(() => {
    if (isDemoMode || loadingMoreMeetings || !meetingsHasMore || !auth.currentUser) return;
    setMeetingsLimit((prev) => {
      const next = Math.min(MAX_MEETINGS_FETCH_LIMIT, prev + DEFAULT_MEETINGS_PAGE_SIZE);
      if (next > prev) {
        setLoadingMoreMeetings(true);
        setSyncEpoch((e) => e + 1);
      }
      return next;
    });
  }, [isDemoMode, loadingMoreMeetings, meetingsHasMore]);

  const findSavedMeetingByTranscript = useCallback(
    (rawTranscript: string): MeetingRecord | null => {
      const list = workspace?.meetings ?? [];
      if (!list.length) return null;
      const needle = normalizeTranscriptForMatch(rawTranscript);
      if (needle.length < 20) return null;
      return list.find((m) => normalizeTranscriptForMatch(m.rawTranscript) === needle) || null;
    },
    [workspace?.meetings]
  );

  const retryWorkspaceSync = useCallback(() => {
    if (auth.currentUser) {
      setSyncEpoch((e) => e + 1);
    }
  }, []);

  const openMeetingInHistory = useCallback((meetingId: string) => {
    setSelectedMeetingId(meetingId);
    setActiveSection('meeting-history');
  }, []);

  const openEmailGeneratorForMeeting = useCallback((meetingId: string) => {
    setEmailTargetMeetingId(meetingId);
    setActiveSection('email-assistant');
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next);
      if (user && !isDemoMode && user.emailVerified) {
        void updateProfileAndSettingsDocs(user.id, { theme: next }).catch(() => {});
      } else if (isDemoMode) {
        setWorkspace((prev) => (prev ? { ...prev, settings: { ...prev.settings, theme: next } } : prev));
      }
    },
    [user, isDemoMode]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const login = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    try {
      setIsDemoMode(false);
      isDemoModeRef.current = false;
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      try {
        await reload(cred.user);
      } catch {
        // Non-fatal: sign-in succeeded and onAuthStateChanged will hydrate the session
      }
      setActiveSection('dashboard');
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      setIsDemoMode(false);
      isDemoModeRef.current = false;
      await signInWithPopup(auth, googleProvider);
      setActiveSection('dashboard');
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password: string, role?: string) => {
    setAuthLoading(true);
    registeringRef.current = true;
    let createdUser: FirebaseUser | null = null;
    try {
      const cleanName = name.trim();
      const cleanRole = (role || 'Operations Lead').trim();
      if (cleanName.length < 2) {
        throw new Error('Full name must be at least 2 characters.');
      }

      setIsDemoMode(false);
      isDemoModeRef.current = false;
      pendingSignupRef.current = { name: cleanName, role: cleanRole };

      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      createdUser = cred.user;

      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // Non-fatal: display name is also stored in Firestore profile
      }

      let postSignupWarning: string | null = null;
      try {
        await sendEmailVerification(cred.user);
        setVerificationCooldown(60);
      } catch (verifyErr) {
        postSignupWarning = mapFirebaseAuthError(verifyErr);
      }

      registeringRef.current = false;
      await hydrateAuthenticatedUser(cred.user);
      setActiveSection('dashboard');

      if (postSignupWarning) {
        throw new Error(
          `Your Firebase account was created, but sending the verification email failed: ${postSignupWarning}`
        );
      }
    } catch (err) {
      pendingSignupRef.current = null;
      if (createdUser) {
        // Auth account already exists in Firebase Authentication; avoid masking with a generic failure
        registeringRef.current = false;
        throw err instanceof Error ? err : new Error(mapFirebaseAuthError(err));
      }
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      registeringRef.current = false;
      setAuthLoading(false);
    }
  }, [hydrateAuthenticatedUser]);

  const sendPasswordReset = useCallback(async (email: string) => {
    setAuthLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const resendVerification = useCallback(async () => {
    if (verificationCooldown > 0) {
      throw new Error(`Please wait ${verificationCooldown}s before requesting another verification email.`);
    }
    const fbUser = auth.currentUser;
    if (!fbUser) {
      throw new Error('No active user session found.');
    }
    try {
      await sendEmailVerification(fbUser);
      setVerificationCooldown(60);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, [verificationCooldown]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    const fbUser = auth.currentUser;
    if (!fbUser) return false;
    try {
      await reload(fbUser);
      await fbUser.getIdToken(true);
      if (fbUser.emailVerified) {
        await hydrateAuthenticatedUser(fbUser);
        return true;
      }
      return false;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, [hydrateAuthenticatedUser]);

  const enterDemoMode = useCallback(() => {
    stopWorkspaceSubscription();
    if (auth.currentUser) {
      void signOut(auth).catch(() => {});
    }
    pendingSignupRef.current = null;
    isDemoModeRef.current = true;
    setIsDemoMode(true);
    setUser(DEMO_USER);
    setWorkspace(createInitialDemoWorkspace());
    setSelectedMeetingId(null);
    setEmailTargetMeetingId(null);
    setVerificationCooldown(0);
    setMeetingsLimit(DEFAULT_MEETINGS_PAGE_SIZE);
    setMeetingsHasMore(false);
    setLoadingMoreMeetings(false);
    setWorkspaceError(null);
    setMeetingsError(null);
    setWorkspaceLoading(false);
    setMeetingsLoading(false);
    setActiveSection('dashboard');
    setAuthReady(true);
  }, [stopWorkspaceSubscription]);

  const logout = useCallback(async () => {
    stopWorkspaceSubscription();
    pendingSignupRef.current = null;
    isDemoModeRef.current = false;
    setIsDemoMode(false);
    setUser(null);
    setWorkspace(null);
    setSelectedMeetingId(null);
    setEmailTargetMeetingId(null);
    setVerificationCooldown(0);
    setMeetingsLimit(DEFAULT_MEETINGS_PAGE_SIZE);
    setMeetingsHasMore(false);
    setLoadingMoreMeetings(false);
    setWorkspaceError(null);
    setMeetingsError(null);
    setWorkspaceLoading(false);
    setMeetingsLoading(false);
    setActiveSection('dashboard');
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, [stopWorkspaceSubscription]);

  const clearPendingAuthTab = useCallback(() => {
    setPendingAuthTab(null);
  }, []);

  const exitDemoToAuth = useCallback(
    async (tab: 'login' | 'register') => {
      setPendingAuthTab(tab);
      await logout();
    },
    [logout]
  );

  const pushDemoActivity = useCallback(
    (ws: WorkspaceData, action: string, category: WorkspaceData['activityLogs'][number]['category'], detail: string) => {
      return [
        {
          id: `demo_act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          action,
          category,
          detail,
          timestamp: new Date().toISOString(),
        },
        ...ws.activityLogs,
      ].slice(0, 200);
    },
    []
  );

  const requireVerifiedUid = useCallback((): string => {
    if (!user || !auth.currentUser) {
      throw new Error('Authentication required. Please sign in.');
    }
    if (!auth.currentUser.emailVerified) {
      throw new Error('Please verify your email address before modifying your workspace.');
    }
    return auth.currentUser.uid;
  }, [user]);

  const updateSettings = useCallback(
    async (payload: Partial<WorkspaceSettings> & { displayName?: string; role?: string }) => {
      if (isDemoMode) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const nextSettings = {
            ...prev.settings,
            ...(payload.theme ? { theme: payload.theme } : {}),
            ...(payload.defaultEmailTone ? { defaultEmailTone: payload.defaultEmailTone } : {}),
            ...(payload.organizationName ? { organizationName: payload.organizationName } : {}),
          };
          return {
            ...prev,
            settings: nextSettings,
            activityLogs: pushDemoActivity(prev, 'Settings updated', 'account', 'Updated Demo Workspace preferences'),
          };
        });
        if (payload.theme) setThemeState(payload.theme);
        if (payload.displayName || payload.role) {
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  name: payload.displayName || prev.name,
                  role: payload.role || prev.role,
                }
              : prev
          );
        }
        return;
      }

      const uid = requireVerifiedUid();
      try {
        await updateProfileAndSettingsDocs(uid, payload);
        if (payload.displayName && auth.currentUser) {
          await updateProfile(auth.currentUser, { displayName: payload.displayName.trim() }).catch(() => {});
        }
        // Keep local state in sync immediately since redundant profile/settings listeners were removed
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            settings: {
              ...prev.settings,
              ...(payload.theme ? { theme: payload.theme } : {}),
              ...(payload.defaultEmailTone ? { defaultEmailTone: payload.defaultEmailTone } : {}),
              ...(payload.organizationName ? { organizationName: payload.organizationName.trim() } : {}),
            },
          };
        });
        if (payload.displayName || payload.role) {
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  ...(payload.displayName ? { name: payload.displayName.trim() } : {}),
                  ...(payload.role ? { role: payload.role.trim() } : {}),
                }
              : prev
          );
        }
        if (payload.theme) setThemeState(payload.theme);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid]
  );

  const analyzeMeeting = useCallback(
    async (payload: {
      title: string;
      date: string;
      department: string;
      transcript: string;
      presetId?: string;
      forceDemo?: boolean;
    }): Promise<AnalysisDraft> => {
      if (isDemoMode || payload.forceDemo) {
        await new Promise((r) => setTimeout(r, 350));
        return demoAnalyzeTranscript(payload.title, payload.transcript, payload.presetId);
      }
      requireVerifiedUid();
      const res = await aiApi.analyzeMeeting({
        title: payload.title,
        date: payload.date,
        department: payload.department,
        transcript: payload.transcript,
      });
      return res.analysis;
    },
    [isDemoMode, requireVerifiedUid]
  );

  const transcribeAudio = useCallback(
    async (audioBase64: string, mimeType: string): Promise<string> => {
      if (isDemoMode) {
        throw new Error('Gemini audio transcription requires a verified account sign-in.');
      }
      requireVerifiedUid();
      const res = await aiApi.transcribeAudio(audioBase64, mimeType);
      return res.transcript;
    },
    [isDemoMode, requireVerifiedUid]
  );

  const saveMeeting = useCallback(
    async (
      payload: Omit<MeetingRecord, 'id' | 'createdAt' | 'updatedAt'>,
      explicitId?: string
    ): Promise<MeetingRecord> => {
      if (isDemoMode) {
        const now = new Date().toISOString();
        const meetingId = explicitId || `demo_mtg_${Date.now()}`;
        const meeting: MeetingRecord = {
          ...payload,
          id: meetingId,
          createdAt: now,
          updatedAt: now,
        };
        setWorkspace((prev) => {
          if (!prev) return prev;
          const exists = prev.meetings.some((m) => m.id === meetingId);
          return {
            ...prev,
            meetings: exists
              ? prev.meetings.map((m) => (m.id === meetingId ? { ...meeting, createdAt: m.createdAt } : m))
              : [meeting, ...prev.meetings],
            activityLogs: pushDemoActivity(
              prev,
              exists ? 'Meeting updated' : 'Meeting saved',
              'meeting',
              `${exists ? 'Updated' : 'Saved'} "${meeting.title}" (${meeting.actionItems.length} action items)`
            ),
          };
        });
        return meeting;
      }

      const uid = requireVerifiedUid();
      try {
        return await saveMeetingDoc(uid, payload, explicitId);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid]
  );

  const updateMeeting = useCallback(
    async (id: string, payload: Partial<MeetingRecord>): Promise<MeetingRecord> => {
      if (isDemoMode) {
        let updatedMeeting: MeetingRecord | null = null;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const meetings = prev.meetings.map((m) => {
            if (m.id !== id) return m;
            updatedMeeting = { ...m, ...payload, updatedAt: new Date().toISOString() };
            return updatedMeeting;
          });
          return {
            ...prev,
            meetings,
            activityLogs: pushDemoActivity(prev, 'Meeting updated', 'meeting', `Updated "${updatedMeeting?.title || id}"`),
          };
        });
        if (!updatedMeeting) throw new Error('Meeting not found.');
        return updatedMeeting;
      }

      const uid = requireVerifiedUid();
      const currentMeeting = workspace?.meetings.find((m) => m.id === id);
      try {
        return await updateMeetingDoc(uid, id, currentMeeting, payload);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const deleteMeeting = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const target = prev.meetings.find((m) => m.id === id);
          return {
            ...prev,
            meetings: prev.meetings.filter((m) => m.id !== id),
            activityLogs: pushDemoActivity(prev, 'Meeting deleted', 'meeting', `Deleted "${target?.title || id}"`),
          };
        });
        return;
      }

      const uid = requireVerifiedUid();
      const target = workspace?.meetings.find((m) => m.id === id);
      try {
        await deleteMeetingDoc(uid, id, target?.title || id);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const convertMeetingTasks = useCallback(
    async (meetingId: string): Promise<{ createdCount: number; skippedDuplicates: number }> => {
      if (isDemoMode) {
        let createdCount = 0;
        let skippedDuplicates = 0;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const meeting = prev.meetings.find((m) => m.id === meetingId);
          if (!meeting) return prev;

          const newTasks: TaskRecord[] = [];
          const now = new Date().toISOString();
          const updatedActionItems = meeting.actionItems.map((item) => {
            if (!item.approved) return item;
            const dup = prev.tasks.some(
              (t) =>
                (t.sourceMeetingId === meeting.id && t.sourceActionItemId === item.id) ||
                (t.sourceMeetingId === meeting.id && normalizeTitle(t.title) === normalizeTitle(item.title))
            );
            const linkedStillExists = Boolean(
              item.convertedTaskId && prev.tasks.some((t) => t.id === item.convertedTaskId)
            );
            if (dup || linkedStillExists) {
              skippedDuplicates += 1;
              return item;
            }
            const taskId = `demo_tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            newTasks.push({
              id: taskId,
              title: item.title,
              description: `Extracted from meeting "${meeting.title}" (${meeting.date})`,
              owner: item.owner || 'Not Specified',
              deadline: item.deadline || 'Not Specified',
              priority: item.priority,
              status: 'todo',
              goalLabel: 'Meeting Action',
              sourceMeetingId: meeting.id,
              sourceMeetingTitle: meeting.title,
              sourceActionItemId: item.id,
              createdAt: now,
              updatedAt: now,
            });
            createdCount += 1;
            return { ...item, convertedTaskId: taskId };
          });

          return {
            ...prev,
            meetings: prev.meetings.map((m) => (m.id === meetingId ? { ...m, actionItems: updatedActionItems } : m)),
            tasks: [...newTasks, ...prev.tasks],
            activityLogs:
              createdCount > 0
                ? pushDemoActivity(
                    prev,
                    'Tasks generated from meeting',
                    'task',
                    `Converted ${createdCount} action item(s) from "${meeting.title}"`
                  )
                : prev.activityLogs,
          };
        });
        return { createdCount, skippedDuplicates };
      }

      const uid = requireVerifiedUid();
      try {
        return await convertMeetingTasksBatch(uid, meetingId);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid]
  );

  const createTask = useCallback(
    async (payload: {
      title: string;
      description: string;
      owner: string;
      deadline: string;
      priority: TaskPriority;
      status: TaskStatus;
      goalLabel?: string;
      tags?: string[];
      subtasks?: TaskRecord['subtasks'];
    }): Promise<TaskRecord> => {
      const cleanTitle = payload.title.trim();
      const cleanOwner = payload.owner.trim() || 'Not Specified';
      const cleanDeadline = payload.deadline.trim() || 'Not Specified';
      const normTitle = normalizeTitle(cleanTitle);
      const normOwner = normalizeTitle(cleanOwner);

      const hasDuplicate = (workspace?.tasks ?? []).some(
        (t) =>
          normalizeTitle(t.title) === normTitle &&
          normalizeTitle(t.owner) === normOwner
      );
      if (hasDuplicate) {
        throw new Error('A task with this title and assigned owner already exists.');
      }

      const normalizedPayload = {
        ...payload,
        title: cleanTitle,
        owner: cleanOwner,
        deadline: cleanDeadline,
      };

      if (isDemoMode) {
        const now = new Date().toISOString();
        const task: TaskRecord = {
          id: `demo_tsk_${Date.now()}`,
          ...normalizedPayload,
          createdAt: now,
          updatedAt: now,
        };
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tasks: [task, ...prev.tasks],
            activityLogs: pushDemoActivity(prev, 'Task created', 'task', `Created "${task.title}"`),
          };
        });
        return task;
      }

      const uid = requireVerifiedUid();
      try {
        return await createTaskDoc(uid, normalizedPayload);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace?.tasks]
  );

  const updateTask = useCallback(
    async (id: string, payload: Partial<TaskRecord>): Promise<TaskRecord> => {
      if (isDemoMode) {
        let updated: TaskRecord | null = null;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const prevTask = prev.tasks.find((t) => t.id === id);
          const tasks = prev.tasks.map((t) => {
            if (t.id !== id) return t;
            updated = { ...t, ...payload, updatedAt: new Date().toISOString() };
            return updated;
          });
          const detail =
            prevTask && payload.status && prevTask.status !== payload.status
              ? `Moved "${prevTask.title}" to ${payload.status.replace('_', ' ')}`
              : `Updated "${updated?.title || id}"`;
          return {
            ...prev,
            tasks,
            activityLogs: pushDemoActivity(prev, 'Task updated', 'task', detail),
          };
        });
        if (!updated) throw new Error('Task not found.');
        return updated;
      }

      const uid = requireVerifiedUid();
      const currentTask = workspace?.tasks.find((t) => t.id === id);
      if (!currentTask) throw new Error('Task not found.');
      try {
        return await updateTaskDoc(uid, id, currentTask, payload);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const target = prev.tasks.find((t) => t.id === id);
          return {
            ...prev,
            tasks: prev.tasks.filter((t) => t.id !== id),
            activityLogs: pushDemoActivity(prev, 'Task deleted', 'task', `Deleted "${target?.title || id}"`),
          };
        });
        return;
      }

      const uid = requireVerifiedUid();
      const target = workspace?.tasks.find((t) => t.id === id);
      try {
        await deleteTaskDoc(uid, id, target?.title || id);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const generateEmailDraft = useCallback(
    async (meetingId: string, tone: EmailTone, recipientContext: string) => {
      if (!workspace) throw new Error('Workspace not initialized.');
      const meeting = workspace.meetings.find((m) => m.id === meetingId);
      if (!meeting) throw new Error('Selected meeting not found.');

      if (isDemoMode) {
        await new Promise((r) => setTimeout(r, 350));
        return demoDraftEmail(meeting, tone, recipientContext);
      }
      requireVerifiedUid();
      const res = await aiApi.draftEmail(meeting, tone, recipientContext);
      return res.draft;
    },
    [isDemoMode, requireVerifiedUid, workspace]
  );

  const saveEmailDraft = useCallback(
    async (payload: {
      meetingId: string;
      meetingTitle: string;
      subject: string;
      recipients: string;
      tone: EmailTone;
      body: string;
    }): Promise<EmailDraftRecord> => {
      if (isDemoMode) {
        const now = new Date().toISOString();
        const draft: EmailDraftRecord = {
          id: `demo_eml_${Date.now()}`,
          ...payload,
          createdAt: now,
          updatedAt: now,
        };
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            emailDrafts: [draft, ...prev.emailDrafts],
            activityLogs: pushDemoActivity(prev, 'Email draft saved', 'email', `Saved draft "${draft.subject}"`),
          };
        });
        return draft;
      }

      const uid = requireVerifiedUid();
      const validMeetingIds = new Set((workspace?.meetings || []).map((m) => m.id));
      try {
        return await saveEmailDoc(uid, payload, validMeetingIds);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const updateEmailDraft = useCallback(
    async (id: string, payload: Partial<EmailDraftRecord>): Promise<EmailDraftRecord> => {
      if (isDemoMode) {
        let updated: EmailDraftRecord | null = null;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const drafts = prev.emailDrafts.map((d) => {
            if (d.id !== id) return d;
            updated = { ...d, ...payload, updatedAt: new Date().toISOString() };
            return updated;
          });
          return {
            ...prev,
            emailDrafts: drafts,
            activityLogs: pushDemoActivity(prev, 'Email draft updated', 'email', `Updated "${updated?.subject || id}"`),
          };
        });
        if (!updated) throw new Error('Email draft not found.');
        return updated;
      }

      const uid = requireVerifiedUid();
      const currentDraft = workspace?.emailDrafts.find((d) => d.id === id);
      if (!currentDraft) throw new Error('Email draft not found.');
      try {
        return await updateEmailDoc(uid, id, currentDraft, payload);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const deleteEmailDraft = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const target = prev.emailDrafts.find((d) => d.id === id);
          return {
            ...prev,
            emailDrafts: prev.emailDrafts.filter((d) => d.id !== id),
            activityLogs: pushDemoActivity(prev, 'Email draft deleted', 'email', `Deleted "${target?.subject || id}"`),
          };
        });
        return;
      }

      const uid = requireVerifiedUid();
      const target = workspace?.emailDrafts.find((d) => d.id === id);
      try {
        await deleteEmailDoc(uid, id, target?.subject || id);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const generateReport = useCallback(
    async (type: ReportType, meetingId?: string): Promise<ReportRecord> => {
      if (!workspace) throw new Error('Workspace not initialized.');
      const metrics = computeWorkspaceMetrics(workspace);
      const selectedMeeting = meetingId ? workspace.meetings.find((m) => m.id === meetingId) : undefined;
      if (type === 'meeting' && !selectedMeeting) {
        throw new Error('Please select a meeting for a Meeting Report.');
      }

      if (isDemoMode) {
        await new Promise((r) => setTimeout(r, 400));
        const report = demoGenerateReport(type, workspace, metrics, selectedMeeting);
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            reports: [report, ...prev.reports],
            activityLogs: pushDemoActivity(prev, 'Report generated', 'report', `Generated "${report.title}"`),
          };
        });
        return report;
      }

      const uid = requireVerifiedUid();
      const res = await aiApi.generateReport(
        type,
        {
          meetings: workspace.meetings,
          tasks: workspace.tasks,
          emailDrafts: workspace.emailDrafts,
        },
        metrics,
        selectedMeeting
      );

      const validMeetingIds = new Set(workspace.meetings.map((m) => m.id));
      try {
        return await saveReportDoc(
          uid,
          {
            type,
            title: res.report.title,
            executiveSummary: res.report.executiveSummary,
            sections: res.report.sections,
            metricsSnapshot: metrics,
            meetingId: selectedMeeting?.id,
          },
          validMeetingIds
        );
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const deleteReport = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const target = prev.reports.find((r) => r.id === id);
          return {
            ...prev,
            reports: prev.reports.filter((r) => r.id !== id),
            activityLogs: pushDemoActivity(prev, 'Report deleted', 'report', `Deleted "${target?.title || id}"`),
          };
        });
        return;
      }

      const uid = requireVerifiedUid();
      const target = workspace?.reports.find((r) => r.id === id);
      try {
        await deleteReportDoc(uid, id, target?.title || id);
      } catch (err) {
        throw new Error(formatReadableFirestoreError(err));
      }
    },
    [isDemoMode, pushDemoActivity, requireVerifiedUid, workspace]
  );

  const askAssistant = useCallback(
    async (question: string, history: Array<{ role: 'user' | 'assistant'; content: string }>) => {
      if (!workspace) throw new Error('Workspace not initialized.');
      if (isDemoMode) {
        await new Promise((r) => setTimeout(r, 300));
        return demoAnswerAssistant(question, workspace);
      }
      const uid = requireVerifiedUid();
      const now = new Date();
      const clientDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const clientTimezone =
        typeof Intl !== 'undefined' && Intl.DateTimeFormat().resolvedOptions().timeZone
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : 'UTC';
      const reply = await aiApi.askAssistant(
        question,
        {
          meetings: workspace.meetings,
          tasks: workspace.tasks,
          emailDrafts: workspace.emailDrafts,
          reports: workspace.reports,
        },
        history,
        clientDate,
        clientTimezone
      );
      void appendActivityDoc(uid, 'AI Assistant query', 'assistant', question.slice(0, 140)).catch(() => {});
      return reply;
    },
    [isDemoMode, requireVerifiedUid, workspace]
  );

  const contextValue = useMemo<WorkspaceContextValue>(
    () => ({
      user,
      isDemoMode,
      workspace,
      activeSection,
      setActiveSection,
      selectedMeetingId,
      setSelectedMeetingId,
      openMeetingInHistory,
      emailTargetMeetingId,
      setEmailTargetMeetingId,
      openEmailGeneratorForMeeting,
      theme,
      toggleTheme,
      setTheme,
      authReady,
      authLoading,
      workspaceLoading,
      meetingsLoading,
      meetingsHasMore,
      loadingMoreMeetings,
      loadMoreMeetings,
      meetingsError,
      workspaceError,
      verificationCooldown,
      retryWorkspaceSync,
      findSavedMeetingByTranscript,
      login,
      loginWithGoogle,
      register,
      sendPasswordReset,
      refreshVerificationStatus,
      resendVerification,
      enterDemoMode,
      exitDemoToAuth,
      pendingAuthTab,
      clearPendingAuthTab,
      logout,
      updateSettings,
      analyzeMeeting,
      transcribeAudio,
      saveMeeting,
      updateMeeting,
      deleteMeeting,
      convertMeetingTasks,
      createTask,
      updateTask,
      deleteTask,
      generateEmailDraft,
      saveEmailDraft,
      updateEmailDraft,
      deleteEmailDraft,
      generateReport,
      deleteReport,
      askAssistant,
    }),
    [
      user,
      isDemoMode,
      workspace,
      activeSection,
      selectedMeetingId,
      openMeetingInHistory,
      emailTargetMeetingId,
      openEmailGeneratorForMeeting,
      theme,
      toggleTheme,
      setTheme,
      authReady,
      authLoading,
      workspaceLoading,
      meetingsLoading,
      meetingsHasMore,
      loadingMoreMeetings,
      loadMoreMeetings,
      meetingsError,
      workspaceError,
      verificationCooldown,
      retryWorkspaceSync,
      findSavedMeetingByTranscript,
      login,
      loginWithGoogle,
      register,
      sendPasswordReset,
      refreshVerificationStatus,
      resendVerification,
      enterDemoMode,
      exitDemoToAuth,
      pendingAuthTab,
      clearPendingAuthTab,
      logout,
      updateSettings,
      analyzeMeeting,
      transcribeAudio,
      saveMeeting,
      updateMeeting,
      deleteMeeting,
      convertMeetingTasks,
      createTask,
      updateTask,
      deleteTask,
      generateEmailDraft,
      saveEmailDraft,
      updateEmailDraft,
      deleteEmailDraft,
      generateReport,
      deleteReport,
      askAssistant,
    ]
  );

  return <WorkspaceContext.Provider value={contextValue}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider.');
  }
  return ctx;
}
