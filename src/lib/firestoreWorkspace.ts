import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import type {
  ActionItemDraft,
  ActivityCategory,
  ActivityRecord,
  EmailDraftRecord,
  EmailTone,
  IntelligenceRubricItem,
  MeetingIntelligenceScore,
  MeetingRecord,
  MeetingRisk,
  ReportMetricsSnapshot,
  ReportRecord,
  ReportSection,
  ReportType,
  RiskCategory,
  RiskSource,
  SubTaskRecord,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  ThemeMode,
  UserProfile,
  WorkspaceData,
  WorkspaceSettings,
} from '../types/workpilot';
import { db, handleFirestoreError, OperationType } from './firebase';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function makeMeetingId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 10);
  return `mtg_${Date.now()}_${rand}`;
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned.length >= 1 ? cleaned : makeDocId(prefix);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return new Date().toISOString();
}

function normalizeTitle(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function sanitizeActionItems(items: ActionItemDraft[]): ActionItemDraft[] {
  return (items || [])
    .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 0)
    .slice(0, 50)
    .map((item, idx) => {
      const clean: ActionItemDraft = {
        id: sanitizeId(item.id || `act_${Date.now()}_${idx}`, 'act'),
        title: String(item.title).trim().slice(0, 200),
        owner: (String(item.owner || 'Not Specified').trim() || 'Not Specified').slice(0, 80),
        deadline: (String(item.deadline || 'Not Specified').trim() || 'Not Specified').slice(0, 40),
        priority: ['low', 'medium', 'high', 'urgent'].includes(item.priority) ? item.priority : 'medium',
        approved: Boolean(item.approved ?? true),
      };
      if (typeof item.priorityReason === 'string' && item.priorityReason.trim()) {
        clean.priorityReason = item.priorityReason.trim().slice(0, 280);
      }
      if (typeof item.convertedTaskId === 'string' && item.convertedTaskId.trim()) {
        clean.convertedTaskId = item.convertedTaskId.trim().slice(0, 128);
      }
      return clean;
    });
}

const VALID_RISK_CATEGORIES = new Set<RiskCategory>([
  'project_delay',
  'unresolved_decision',
  'missing_responsibility',
  'resource_limitation',
  'deadline_conflict',
  'dependency_blocker',
  'other',
]);

function sanitizeRisks(risks?: MeetingRisk[]): MeetingRisk[] {
  if (!Array.isArray(risks)) return [];
  return risks
    .filter((r) => r && typeof r.description === 'string' && r.description.trim().length > 0)
    .slice(0, 30)
    .map((r) => {
      const clean: MeetingRisk = {
        description: String(r.description).trim().slice(0, 300),
        severity: (['low', 'medium', 'high'].includes(r.severity) ? r.severity : 'medium') as
          | 'low'
          | 'medium'
          | 'high',
      };
      if (r.category && VALID_RISK_CATEGORIES.has(r.category)) {
        clean.category = r.category;
      }
      if (r.source === 'explicit' || r.source === 'inferred') {
        clean.source = r.source as RiskSource;
      }
      if (typeof r.evidence === 'string' && r.evidence.trim()) {
        clean.evidence = r.evidence.trim().slice(0, 400);
      }
      if (typeof r.recommendedAction === 'string' && r.recommendedAction.trim()) {
        clean.recommendedAction = r.recommendedAction.trim().slice(0, 320);
      }
      return clean;
    });
}

function sanitizeRubricItem(raw: unknown): IntelligenceRubricItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const scoreNum = Number(obj.score);
  if (!Number.isFinite(scoreNum)) return null;
  const score = Math.max(0, Math.min(20, Math.round(scoreNum)));
  return {
    score,
    maxScore: 20,
    explanation: typeof obj.explanation === 'string' ? obj.explanation.trim().slice(0, 320) : '',
  };
}

function sanitizeIntelligenceScore(raw: unknown): MeetingIntelligenceScore | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const clarityOfObjectives = sanitizeRubricItem(obj.clarityOfObjectives);
  const clearDecisions = sanitizeRubricItem(obj.clearDecisions);
  const assignedResponsibilities = sanitizeRubricItem(obj.assignedResponsibilities);
  const definedDeadlines = sanitizeRubricItem(obj.definedDeadlines);
  const resolutionOfPoints = sanitizeRubricItem(obj.resolutionOfPoints);
  if (
    !clarityOfObjectives ||
    !clearDecisions ||
    !assignedResponsibilities ||
    !definedDeadlines ||
    !resolutionOfPoints
  ) {
    return undefined;
  }
  const computedTotal = Math.max(
    0,
    Math.min(
      100,
      clarityOfObjectives.score +
        clearDecisions.score +
        assignedResponsibilities.score +
        definedDeadlines.score +
        resolutionOfPoints.score
    )
  );
  const improvementSuggestions = Array.isArray(obj.improvementSuggestions)
    ? obj.improvementSuggestions
        .map((s) => String(s).trim().slice(0, 260))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  return {
    total: computedTotal,
    clarityOfObjectives,
    clearDecisions,
    assignedResponsibilities,
    definedDeadlines,
    resolutionOfPoints,
    improvementSuggestions,
    isAiEstimate: true,
  };
}

function sanitizeSubtasks(subtasks?: SubTaskRecord[]): SubTaskRecord[] {
  if (!Array.isArray(subtasks)) return [];
  return subtasks
    .filter((s) => s && typeof s.title === 'string' && s.title.trim().length > 0)
    .slice(0, 25)
    .map((s, idx) => ({
      id: sanitizeId(s.id || `sub_${Date.now()}_${idx}`, 'sub'),
      title: String(s.title).trim().slice(0, 160),
      completed: Boolean(s.completed),
    }));
}

function sanitizeTags(tags?: string[]): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .map((t) => String(t).trim().slice(0, 28))
    .filter(Boolean)
    .slice(0, 10);
}

const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'dark',
  defaultEmailTone: 'executive',
  organizationName: 'My Workspace',
};

export async function ensureUserProfileAndSettings(
  fbUser: FirebaseUser,
  options?: { name?: string; role?: string; theme?: ThemeMode }
): Promise<{ profile: UserProfile; settings: WorkspaceSettings }> {
  const uid = fbUser.uid;
  const userPath = `users/${uid}`;
  const settingsPath = `users/${uid}/settings/preferences`;
  const userRef = doc(db, 'users', uid);
  const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');

  let profileData: Record<string, unknown> | null = null;
  let profileExists = false;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      profileExists = true;
      profileData = snap.data();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!profileExists) {
    try {
      const safeName =
        (options?.name?.trim() ||
          fbUser.displayName?.trim() ||
          fbUser.email?.split('@')[0]?.trim() ||
          'Workspace Member').slice(0, 80) || 'Workspace Member';
      const safeRole = (options?.role?.trim() || 'Operations Lead').slice(0, 60) || 'Operations Lead';
      const safeEmail = (fbUser.email?.trim() || `${uid}@workspace.local`).slice(0, 160);

      const newProfile = {
        uid,
        email: safeEmail,
        name: safeName,
        role: safeRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, newProfile);
      profileData = {
        uid,
        email: safeEmail,
        name: safeName,
        role: safeRole,
        createdAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }

  let settingsData: WorkspaceSettings = { ...DEFAULT_SETTINGS };
  let settingsExists = false;
  try {
    const settingsSnap = await getDoc(settingsRef);
    if (settingsSnap.exists()) {
      settingsExists = true;
      const raw = settingsSnap.data();
      settingsData = {
        theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : 'dark',
        defaultEmailTone:
          raw.defaultEmailTone === 'executive' ||
          raw.defaultEmailTone === 'collaborative' ||
          raw.defaultEmailTone === 'action_focused'
            ? raw.defaultEmailTone
            : 'executive',
        organizationName:
          typeof raw.organizationName === 'string' && raw.organizationName.trim()
            ? raw.organizationName.trim()
            : 'My Workspace',
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, settingsPath);
  }

  if (!settingsExists) {
    try {
      const initialTheme: ThemeMode = options?.theme === 'light' ? 'light' : 'dark';
      await setDoc(settingsRef, {
        userId: uid,
        theme: initialTheme,
        defaultEmailTone: 'executive',
        organizationName: 'My Workspace',
        updatedAt: serverTimestamp(),
      });
      settingsData = {
        theme: initialTheme,
        defaultEmailTone: 'executive',
        organizationName: 'My Workspace',
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, settingsPath);
    }
  }

  const profile: UserProfile = {
    id: uid,
    email: String(profileData?.email || fbUser.email || ''),
    name: String(profileData?.name || fbUser.displayName || 'Workspace Member'),
    role: String(profileData?.role || 'Operations Lead'),
    emailVerified: fbUser.emailVerified,
    createdAt: toIsoString(profileData?.createdAt),
  };

  return { profile, settings: settingsData };
}

export interface WorkspaceSnapshotHandlers {
  onProfileUpdate: (profileUpdate: Partial<UserProfile>) => void;
  onWorkspaceUpdate: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
  onMeetingsReady?: (hasMore: boolean) => void;
  onMeetingsError?: (err: Error) => void;
  onReady: () => void;
  onError: (err: Error) => void;
}

export interface WorkspaceSubscribeOptions {
  meetingsLimit?: number;
  tasksLimit?: number;
  emailsLimit?: number;
  reportsLimit?: number;
  activityLimit?: number;
}

export const DEFAULT_MEETINGS_PAGE_SIZE = 50;
export const MAX_MEETINGS_FETCH_LIMIT = 200;

export function subscribeWorkspace(
  uid: string,
  handlers: WorkspaceSnapshotHandlers,
  options?: WorkspaceSubscribeOptions
): Unsubscribe {
  let active = true;
  const meetingsLimit = Math.max(
    10,
    Math.min(MAX_MEETINGS_FETCH_LIMIT, options?.meetingsLimit ?? DEFAULT_MEETINGS_PAGE_SIZE)
  );
  const tasksLimit = Math.max(20, Math.min(250, options?.tasksLimit ?? 150));
  const emailsLimit = Math.max(10, Math.min(200, options?.emailsLimit ?? 40));
  const reportsLimit = Math.max(10, Math.min(200, options?.reportsLimit ?? 40));
  const activityLimit = Math.max(10, Math.min(200, options?.activityLimit ?? 50));

  const loaded = {
    meetings: false,
    tasks: false,
    emails: false,
    reports: false,
    activity: false,
  };

  const maybeNotifyReady = () => {
    if (
      active &&
      loaded.meetings &&
      loaded.tasks &&
      loaded.emails &&
      loaded.reports &&
      loaded.activity
    ) {
      handlers.onReady();
    }
  };

  const reportSnapshotError = (err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      if (active) {
        handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  };

  const meetingsPath = `users/${uid}/meetings`;
  const unsubMeetings = onSnapshot(
    query(collection(db, 'users', uid, 'meetings'), where('userId', '==', uid), limit(meetingsLimit)),
    (snap) => {
      if (!active) return;
      const meetings: MeetingRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            title: String(data.title || 'Untitled Meeting'),
            date: String(data.date || '').trim() || 'Not Specified',
            department: String(data.department || 'Not Specified'),
            rawTranscript: String(data.rawTranscript || ''),
            summary: String(data.summary || ''),
            participants: Array.isArray(data.participants) ? data.participants.map(String) : [],
            topics: Array.isArray(data.topics) ? data.topics.map(String) : [],
            decisions: Array.isArray(data.decisions) ? data.decisions.map(String) : [],
            actionItems: Array.isArray(data.actionItems) ? sanitizeActionItems(data.actionItems) : [],
            unresolvedQuestions: Array.isArray(data.unresolvedQuestions)
              ? data.unresolvedQuestions.map(String)
              : [],
            risks: sanitizeRisks(Array.isArray(data.risks) ? (data.risks as MeetingRisk[]) : []),
            followUpActions: Array.isArray(data.followUpActions) ? data.followUpActions.map(String) : [],
            intelligenceScore: sanitizeIntelligenceScore(data.intelligenceScore),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      handlers.onWorkspaceUpdate((prev) => ({ ...prev, meetings }));
      loaded.meetings = true;
      const hasMore = snap.docs.length >= meetingsLimit && meetingsLimit < MAX_MEETINGS_FETCH_LIMIT;
      handlers.onMeetingsReady?.(hasMore);
      maybeNotifyReady();
    },
    (err) => {
      loaded.meetings = true;
      try {
        handleFirestoreError(err, OperationType.LIST, meetingsPath);
      } catch (wrapped) {
        if (active) {
          const errorObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          handlers.onMeetingsError?.(errorObj);
          handlers.onError(errorObj);
        }
      }
    }
  );

  const tasksPath = `users/${uid}/tasks`;
  const unsubTasks = onSnapshot(
    query(collection(db, 'users', uid, 'tasks'), where('userId', '==', uid), limit(tasksLimit)),
    (snap) => {
      if (!active) return;
      const tasks: TaskRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          const record: TaskRecord = {
            id: String(data.id || d.id),
            title: String(data.title || ''),
            description: String(data.description || ''),
            owner: String(data.owner || 'Not Specified'),
            deadline: String(data.deadline || 'Not Specified'),
            priority: (['low', 'medium', 'high', 'urgent'].includes(data.priority)
              ? data.priority
              : 'medium') as TaskPriority,
            status: (['todo', 'in_progress', 'completed'].includes(data.status)
              ? data.status
              : 'todo') as TaskStatus,
            goalLabel: typeof data.goalLabel === 'string' && data.goalLabel ? data.goalLabel : undefined,
            tags: Array.isArray(data.tags) && data.tags.length > 0 ? data.tags.map(String) : undefined,
            subtasks: Array.isArray(data.subtasks) ? sanitizeSubtasks(data.subtasks) : [],
            sourceMeetingId:
              typeof data.sourceMeetingId === 'string' && data.sourceMeetingId ? data.sourceMeetingId : undefined,
            sourceMeetingTitle:
              typeof data.sourceMeetingTitle === 'string' && data.sourceMeetingTitle
                ? data.sourceMeetingTitle
                : undefined,
            sourceActionItemId:
              typeof data.sourceActionItemId === 'string' && data.sourceActionItemId
                ? data.sourceActionItemId
                : undefined,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
          return record;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      handlers.onWorkspaceUpdate((prev) => ({ ...prev, tasks }));
      loaded.tasks = true;
      maybeNotifyReady();
    },
    (err) => reportSnapshotError(err, OperationType.LIST, tasksPath)
  );

  const emailsPath = `users/${uid}/emails`;
  const unsubEmails = onSnapshot(
    query(collection(db, 'users', uid, 'emails'), where('userId', '==', uid), limit(emailsLimit)),
    (snap) => {
      if (!active) return;
      const emailDrafts: EmailDraftRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            meetingId: String(data.meetingId || ''),
            meetingTitle: String(data.meetingTitle || 'General Follow-up'),
            subject: String(data.subject || ''),
            recipients: String(data.recipients || ''),
            tone: (['executive', 'collaborative', 'action_focused'].includes(data.tone)
              ? data.tone
              : 'executive') as EmailTone,
            body: String(data.body || ''),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      handlers.onWorkspaceUpdate((prev) => ({ ...prev, emailDrafts }));
      loaded.emails = true;
      maybeNotifyReady();
    },
    (err) => reportSnapshotError(err, OperationType.LIST, emailsPath)
  );

  const reportsPath = `users/${uid}/reports`;
  const unsubReports = onSnapshot(
    query(collection(db, 'users', uid, 'reports'), where('userId', '==', uid), limit(reportsLimit)),
    (snap) => {
      if (!active) return;
      const reports: ReportRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            type: (['meeting', 'task_progress', 'weekly_summary'].includes(data.type)
              ? data.type
              : 'weekly_summary') as ReportType,
            title: String(data.title || 'WorkPilot Report'),
            executiveSummary: String(data.executiveSummary || ''),
            sections: Array.isArray(data.sections) ? (data.sections as ReportSection[]) : [],
            metricsSnapshot: (data.metricsSnapshot || {
              totalMeetings: 0,
              totalTasks: 0,
              todoTasks: 0,
              inProgressTasks: 0,
              completedTasks: 0,
              completionRate: 0,
              highPriorityOpen: 0,
              emailDraftsCount: 0,
            }) as ReportMetricsSnapshot,
            meetingId: typeof data.meetingId === 'string' && data.meetingId ? data.meetingId : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      handlers.onWorkspaceUpdate((prev) => ({ ...prev, reports }));
      loaded.reports = true;
      maybeNotifyReady();
    },
    (err) => reportSnapshotError(err, OperationType.LIST, reportsPath)
  );

  const activityPath = `users/${uid}/activity`;
  const unsubActivity = onSnapshot(
    query(collection(db, 'users', uid, 'activity'), where('userId', '==', uid), limit(activityLimit)),
    (snap) => {
      if (!active) return;
      const activityLogs: ActivityRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            action: String(data.action || ''),
            category: (['meeting', 'task', 'email', 'report', 'assistant', 'account'].includes(data.category)
              ? data.category
              : 'account') as ActivityCategory,
            detail: String(data.detail || ''),
            timestamp: toIsoString(data.timestamp),
          };
        })
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

      handlers.onWorkspaceUpdate((prev) => ({ ...prev, activityLogs }));
      loaded.activity = true;
      maybeNotifyReady();
    },
    (err) => reportSnapshotError(err, OperationType.LIST, activityPath)
  );

  return () => {
    active = false;
    unsubMeetings();
    unsubTasks();
    unsubEmails();
    unsubReports();
    unsubActivity();
  };
}

export async function appendActivityDoc(
  uid: string,
  action: string,
  category: ActivityCategory,
  detail: string
): Promise<void> {
  const id = makeDocId('act');
  const path = `users/${uid}/activity/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'activity', id), {
      id,
      userId: uid,
      action: (action.trim() || 'Workspace activity').slice(0, 120),
      category,
      detail: (detail.trim() || action.trim() || 'Activity recorded').slice(0, 400),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProfileAndSettingsDocs(
  uid: string,
  payload: Partial<WorkspaceSettings> & { displayName?: string; role?: string }
): Promise<void> {
  const batch = writeBatch(db);
  let hasProfileUpdate = false;
  let hasSettingsUpdate = false;

  const profileUpdates: Record<string, unknown> = {};
  if (typeof payload.displayName === 'string' && payload.displayName.trim().length >= 1) {
    profileUpdates.name = payload.displayName.trim().slice(0, 80);
    hasProfileUpdate = true;
  }
  if (typeof payload.role === 'string' && payload.role.trim().length >= 1) {
    profileUpdates.role = payload.role.trim().slice(0, 60);
    hasProfileUpdate = true;
  }
  if (hasProfileUpdate) {
    profileUpdates.updatedAt = serverTimestamp();
    batch.update(doc(db, 'users', uid), profileUpdates);
  }

  const settingsUpdates: Record<string, unknown> = {};
  if (payload.theme === 'dark' || payload.theme === 'light') {
    settingsUpdates.theme = payload.theme;
    hasSettingsUpdate = true;
  }
  if (
    payload.defaultEmailTone === 'executive' ||
    payload.defaultEmailTone === 'collaborative' ||
    payload.defaultEmailTone === 'action_focused'
  ) {
    settingsUpdates.defaultEmailTone = payload.defaultEmailTone;
    hasSettingsUpdate = true;
  }
  if (typeof payload.organizationName === 'string' && payload.organizationName.trim().length >= 1) {
    settingsUpdates.organizationName = payload.organizationName.trim().slice(0, 80);
    hasSettingsUpdate = true;
  }
  if (hasSettingsUpdate) {
    settingsUpdates.updatedAt = serverTimestamp();
    batch.update(doc(db, 'users', uid, 'settings', 'preferences'), settingsUpdates);
  }

  if (!hasProfileUpdate && !hasSettingsUpdate) return;

  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Settings updated',
    category: 'account',
    detail: 'Updated profile or workspace preferences',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/settings/preferences`);
  }
}

export async function saveMeetingDoc(
  uid: string,
  payload: Omit<MeetingRecord, 'id' | 'createdAt' | 'updatedAt'>,
  explicitId?: string
): Promise<MeetingRecord> {
  const id = explicitId ? sanitizeId(explicitId, 'mtg') : makeMeetingId();
  const title = (payload.title.trim() || 'Untitled Meeting').slice(0, 140);
  const date = (payload.date.trim() || 'Not Specified').slice(0, 30);
  const department = (payload.department?.trim() || 'Not Specified').slice(0, 80);
  const rawTranscript = (payload.rawTranscript || '').slice(0, 120000);
  const summary = (payload.summary.trim() || 'Not Specified').slice(0, 4000);
  const participants = (payload.participants || []).map((p) => String(p).trim().slice(0, 80)).filter(Boolean).slice(0, 40);
  const topics = (payload.topics || []).map((t) => String(t).trim().slice(0, 200)).filter(Boolean).slice(0, 40);
  const decisions = (payload.decisions || []).map((d) => String(d).trim().slice(0, 400)).filter(Boolean).slice(0, 50);
  const unresolvedQuestions = (payload.unresolvedQuestions || []).map((q) => String(q).trim().slice(0, 400)).filter(Boolean).slice(0, 50);
  const actionItems = sanitizeActionItems(payload.actionItems || []);
  const risks = sanitizeRisks(payload.risks || []);
  const intelligenceScore = sanitizeIntelligenceScore(payload.intelligenceScore);
  const followUpActions = (payload.followUpActions || []).map((f) => String(f).trim().slice(0, 300)).filter(Boolean).slice(0, 30);

  const meetingRef = doc(db, 'users', uid, 'meetings', id);
  const path = `users/${uid}/meetings/${id}`;

  try {
    // Idempotency check: if a retry arrives after the document was already written,
    // update it instead of creating a duplicate or failing on createdAt immutability.
    if (explicitId) {
      const existingSnap = await getDoc(meetingRef);
      if (existingSnap.exists()) {
        return await updateMeetingDoc(uid, id, undefined, {
          title,
          date,
          department,
          summary,
          participants: participants.length ? participants : ['Not Specified'],
          topics,
          decisions,
          actionItems,
          unresolvedQuestions,
          risks,
          followUpActions,
          ...(intelligenceScore ? { intelligenceScore } : {}),
        });
      }
    }

    // Write meeting document first; Firestore confirmation here guarantees cloud persistence
    await setDoc(meetingRef, {
      id,
      userId: uid,
      title,
      date,
      department,
      rawTranscript,
      summary,
      participants: participants.length ? participants : ['Not Specified'],
      topics,
      decisions,
      actionItems,
      unresolvedQuestions,
      risks,
      followUpActions,
      ...(intelligenceScore ? { intelligenceScore } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  // Non-blocking audit log so an activity write hiccup never triggers a false save failure or retry duplicate
  void appendActivityDoc(
    uid,
    'Meeting saved',
    'meeting',
    `Saved "${title}" (${actionItems.length} action items)`
  ).catch(() => {});

  const nowIso = new Date().toISOString();
  return {
    id,
    title,
    date,
    department,
    rawTranscript,
    summary,
    participants: participants.length ? participants : ['Not Specified'],
    topics,
    decisions,
    actionItems,
    unresolvedQuestions,
    risks,
    followUpActions,
    ...(intelligenceScore ? { intelligenceScore } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateMeetingDoc(
  uid: string,
  meetingId: string,
  currentMeeting: MeetingRecord | undefined,
  payload: Partial<MeetingRecord>
): Promise<MeetingRecord> {
  const path = `users/${uid}/meetings/${meetingId}`;
  let baseMeeting = currentMeeting;
  if (!baseMeeting) {
    try {
      const snap = await getDoc(doc(db, 'users', uid, 'meetings', meetingId));
      if (!snap.exists()) {
        throw new Error('Meeting not found.');
      }
      const d = snap.data();
      baseMeeting = {
        id: String(d.id || snap.id),
        title: String(d.title || 'Untitled Meeting'),
        date: String(d.date || ''),
        department: String(d.department || 'Not Specified'),
        rawTranscript: String(d.rawTranscript || ''),
        summary: String(d.summary || ''),
        participants: Array.isArray(d.participants) ? d.participants.map(String) : [],
        topics: Array.isArray(d.topics) ? d.topics.map(String) : [],
        decisions: Array.isArray(d.decisions) ? d.decisions.map(String) : [],
        actionItems: sanitizeActionItems((d.actionItems as ActionItemDraft[]) || []),
        unresolvedQuestions: Array.isArray(d.unresolvedQuestions) ? d.unresolvedQuestions.map(String) : [],
        risks: sanitizeRisks(Array.isArray(d.risks) ? (d.risks as MeetingRisk[]) : []),
        followUpActions: Array.isArray(d.followUpActions) ? d.followUpActions.map(String) : [],
        intelligenceScore: sanitizeIntelligenceScore(d.intelligenceScore),
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
      };
    } catch (error) {
      if (error instanceof Error && error.message === 'Meeting not found.') {
        throw error;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  const updates: Record<string, unknown> = {
    department: (baseMeeting.department || 'Not Specified').slice(0, 80),
    topics: Array.isArray(baseMeeting.topics) ? baseMeeting.topics.slice(0, 40) : [],
    followUpActions: Array.isArray(baseMeeting.followUpActions) ? baseMeeting.followUpActions.slice(0, 30) : [],
    updatedAt: serverTimestamp(),
  };

  const nextMeeting: MeetingRecord = {
    ...baseMeeting,
    department: baseMeeting.department || 'Not Specified',
    topics: Array.isArray(baseMeeting.topics) ? baseMeeting.topics : [],
    followUpActions: Array.isArray(baseMeeting.followUpActions) ? baseMeeting.followUpActions : [],
    updatedAt: new Date().toISOString(),
  };

  if (typeof payload.title === 'string' && payload.title.trim()) {
    nextMeeting.title = payload.title.trim().slice(0, 140);
    updates.title = nextMeeting.title;
  }
  if (typeof payload.date === 'string' && payload.date.trim()) {
    nextMeeting.date = payload.date.trim().slice(0, 30);
    updates.date = nextMeeting.date;
  }
  if (typeof payload.department === 'string' && payload.department.trim()) {
    nextMeeting.department = payload.department.trim().slice(0, 80);
    updates.department = nextMeeting.department;
  }
  if (typeof payload.summary === 'string' && payload.summary.trim()) {
    nextMeeting.summary = payload.summary.trim().slice(0, 4000);
    updates.summary = nextMeeting.summary;
  }
  if (Array.isArray(payload.participants)) {
    nextMeeting.participants = payload.participants.map((p) => String(p).trim().slice(0, 80)).filter(Boolean).slice(0, 40);
    updates.participants = nextMeeting.participants;
  }
  if (Array.isArray(payload.topics)) {
    nextMeeting.topics = payload.topics.map((t) => String(t).trim().slice(0, 200)).filter(Boolean).slice(0, 40);
    updates.topics = nextMeeting.topics;
  }
  if (Array.isArray(payload.decisions)) {
    nextMeeting.decisions = payload.decisions.map((d) => String(d).trim().slice(0, 400)).filter(Boolean).slice(0, 50);
    updates.decisions = nextMeeting.decisions;
  }
  if (Array.isArray(payload.unresolvedQuestions)) {
    nextMeeting.unresolvedQuestions = payload.unresolvedQuestions.map((q) => String(q).trim().slice(0, 400)).filter(Boolean).slice(0, 50);
    updates.unresolvedQuestions = nextMeeting.unresolvedQuestions;
  }
  if (Array.isArray(payload.actionItems)) {
    nextMeeting.actionItems = sanitizeActionItems(payload.actionItems);
    updates.actionItems = nextMeeting.actionItems;
  }
  if (Array.isArray(payload.risks)) {
    nextMeeting.risks = sanitizeRisks(payload.risks);
    updates.risks = nextMeeting.risks;
  }
  if (Array.isArray(payload.followUpActions)) {
    nextMeeting.followUpActions = payload.followUpActions.map((f) => String(f).trim().slice(0, 300)).filter(Boolean).slice(0, 30);
    updates.followUpActions = nextMeeting.followUpActions;
  }
  if (payload.intelligenceScore) {
    const cleanScore = sanitizeIntelligenceScore(payload.intelligenceScore);
    if (cleanScore) {
      nextMeeting.intelligenceScore = cleanScore;
      updates.intelligenceScore = cleanScore;
    }
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'meetings', meetingId), updates);
  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Meeting updated',
    category: 'meeting',
    detail: `Updated "${nextMeeting.title}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return nextMeeting;
}

export async function deleteMeetingDoc(uid: string, meetingId: string, meetingTitle: string): Promise<void> {
  const path = `users/${uid}/meetings/${meetingId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'meetings', meetingId));
  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Meeting deleted',
    category: 'meeting',
    detail: `Deleted "${meetingTitle || meetingId}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function convertMeetingTasksBatch(
  uid: string,
  meetingId: string
): Promise<{ createdCount: number; skippedDuplicates: number }> {
  const meetingPath = `users/${uid}/meetings/${meetingId}`;
  const tasksPath = `users/${uid}/tasks`;

  let meetingSnap;
  let existingTasksSnap;
  try {
    meetingSnap = await getDoc(doc(db, 'users', uid, 'meetings', meetingId));
    if (!meetingSnap.exists()) {
      throw new Error('Meeting not found.');
    }
    existingTasksSnap = await getDocs(
      query(collection(db, 'users', uid, 'tasks'), where('userId', '==', uid), limit(250))
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'Meeting not found.') {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, meetingPath);
  }

  const meetingData = meetingSnap.data();
  const meetingTitle = String(meetingData.title || 'Untitled Meeting').slice(0, 140);
  const meetingDate = String(meetingData.date || '');
  const actionItems = sanitizeActionItems((meetingData.actionItems as ActionItemDraft[]) || []);
  const existingTasks = existingTasksSnap.docs.map((d) => d.data());

  let createdCount = 0;
  let skippedDuplicates = 0;
  const batch = writeBatch(db);
  const seenItemIds = new Set<string>();
  const seenNormalizedTitles = new Set<string>();

  const updatedActionItems = actionItems.map((item, idx) => {
    if (!item.approved) return item;

    const normTitle = normalizeTitle(item.title);
    const duplicateExists =
      seenItemIds.has(item.id) ||
      seenNormalizedTitles.has(normTitle) ||
      existingTasks.some(
        (t) =>
          (t.sourceMeetingId === meetingId && t.sourceActionItemId === item.id) ||
          (t.sourceMeetingId === meetingId && normalizeTitle(String(t.title || '')) === normTitle)
      );

    const linkedTaskStillExists = Boolean(
      item.convertedTaskId && existingTasks.some((t) => String(t.id || '') === item.convertedTaskId)
    );

    if (duplicateExists || linkedTaskStillExists) {
      skippedDuplicates += 1;
      return item;
    }

    seenItemIds.add(item.id);
    seenNormalizedTitles.add(normTitle);

    const taskId = makeDocId(`tsk_${idx}`);
    batch.set(doc(db, 'users', uid, 'tasks', taskId), {
      id: taskId,
      userId: uid,
      title: item.title.slice(0, 200),
      description: `Extracted from meeting "${meetingTitle}" (${meetingDate || 'Not Specified'})`.slice(0, 1200),
      owner: (item.owner || 'Not Specified').slice(0, 80),
      deadline: (item.deadline || 'Not Specified').slice(0, 40),
      priority: ['low', 'medium', 'high', 'urgent'].includes(item.priority) ? item.priority : 'medium',
      status: 'todo',
      goalLabel: 'Meeting Action',
      tags: [],
      subtasks: [],
      sourceMeetingId: meetingId,
      sourceMeetingTitle: meetingTitle,
      sourceActionItemId: item.id.slice(0, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    createdCount += 1;
    return { ...item, convertedTaskId: taskId };
  });

  if (createdCount === 0) {
    return { createdCount: 0, skippedDuplicates };
  }

  const meetingUpdatePayload: Record<string, unknown> = {
    actionItems: updatedActionItems,
    updatedAt: serverTimestamp(),
  };
  if (typeof meetingData.department !== 'string' || !meetingData.department.trim()) {
    meetingUpdatePayload.department = 'Not Specified';
  }
  if (!Array.isArray(meetingData.topics)) {
    meetingUpdatePayload.topics = [];
  }
  if (!Array.isArray(meetingData.followUpActions)) {
    meetingUpdatePayload.followUpActions = [];
  }

  batch.update(doc(db, 'users', uid, 'meetings', meetingId), meetingUpdatePayload);

  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Tasks generated from meeting',
    category: 'task',
    detail: `Converted ${createdCount} action item(s) from "${meetingTitle}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, tasksPath);
  }

  return { createdCount, skippedDuplicates };
}

export async function createTaskDoc(
  uid: string,
  payload: {
    title: string;
    description: string;
    owner: string;
    deadline: string;
    priority: TaskPriority;
    status: TaskStatus;
    goalLabel?: string;
    tags?: string[];
    subtasks?: SubTaskRecord[];
  }
): Promise<TaskRecord> {
  const id = makeDocId('tsk');
  const title = payload.title.trim().slice(0, 200);
  if (!title) {
    throw new Error('Task title is required.');
  }
  const description = (payload.description || '').trim().slice(0, 1200);
  const owner = (payload.owner.trim() || 'Not Specified').slice(0, 80);
  const deadline = (payload.deadline.trim() || 'Not Specified').slice(0, 40);
  const priority: TaskPriority = ['low', 'medium', 'high', 'urgent'].includes(payload.priority)
    ? payload.priority
    : 'medium';
  const status: TaskStatus = ['todo', 'in_progress', 'completed'].includes(payload.status)
    ? payload.status
    : 'todo';
  const goalLabel = (payload.goalLabel || '').trim().slice(0, 40);
  const tags = sanitizeTags(payload.tags);
  const subtasks = sanitizeSubtasks(payload.subtasks);

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'tasks', id), {
    id,
    userId: uid,
    title,
    description,
    owner,
    deadline,
    priority,
    status,
    goalLabel,
    tags,
    subtasks,
    sourceMeetingId: '',
    sourceMeetingTitle: '',
    sourceActionItemId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Task created',
    category: 'task',
    detail: `Created "${title}" (${priority})`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/tasks/${id}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id,
    title,
    description,
    owner,
    deadline,
    priority,
    status,
    goalLabel: goalLabel || undefined,
    tags: tags.length > 0 ? tags : undefined,
    subtasks,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateTaskDoc(
  uid: string,
  taskId: string,
  currentTask: TaskRecord,
  payload: Partial<TaskRecord>
): Promise<TaskRecord> {
  const path = `users/${uid}/tasks/${taskId}`;
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  const nextTask: TaskRecord = {
    ...currentTask,
    updatedAt: new Date().toISOString(),
  };

  if (typeof payload.title === 'string' && payload.title.trim()) {
    nextTask.title = payload.title.trim().slice(0, 200);
    updates.title = nextTask.title;
  }
  if (typeof payload.description === 'string') {
    nextTask.description = payload.description.trim().slice(0, 1200);
    updates.description = nextTask.description;
  }
  if (typeof payload.owner === 'string') {
    nextTask.owner = (payload.owner.trim() || 'Not Specified').slice(0, 80);
    updates.owner = nextTask.owner;
  }
  if (typeof payload.deadline === 'string') {
    nextTask.deadline = (payload.deadline.trim() || 'Not Specified').slice(0, 40);
    updates.deadline = nextTask.deadline;
  }
  if (payload.priority && ['low', 'medium', 'high', 'urgent'].includes(payload.priority)) {
    nextTask.priority = payload.priority;
    updates.priority = payload.priority;
  }
  if (payload.status && ['todo', 'in_progress', 'completed'].includes(payload.status)) {
    nextTask.status = payload.status;
    updates.status = payload.status;
  }
  if (payload.goalLabel !== undefined) {
    const cleanGoal = String(payload.goalLabel || '').trim().slice(0, 40);
    nextTask.goalLabel = cleanGoal || undefined;
    updates.goalLabel = cleanGoal;
  }
  if (Array.isArray(payload.tags)) {
    const cleanTags = sanitizeTags(payload.tags);
    nextTask.tags = cleanTags.length > 0 ? cleanTags : undefined;
    updates.tags = cleanTags;
  }
  if (Array.isArray(payload.subtasks)) {
    const cleanSubtasks = sanitizeSubtasks(payload.subtasks);
    nextTask.subtasks = cleanSubtasks;
    updates.subtasks = cleanSubtasks;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'tasks', taskId), updates);

  const activityDetail =
    payload.status && currentTask.status !== payload.status
      ? `Moved "${nextTask.title}" to ${payload.status.replace('_', ' ')}`
      : `Updated "${nextTask.title}"`;
  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Task updated',
    category: 'task',
    detail: activityDetail.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return nextTask;
}

export async function deleteTaskDoc(uid: string, taskId: string, taskTitle: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'tasks', taskId));
  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Task deleted',
    category: 'task',
    detail: `Deleted "${taskTitle || taskId}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveEmailDoc(
  uid: string,
  payload: {
    meetingId: string;
    meetingTitle: string;
    subject: string;
    recipients: string;
    tone: EmailTone;
    body: string;
  },
  validMeetingIds: Set<string>
): Promise<EmailDraftRecord> {
  const id = makeDocId('eml');
  const meetingId = payload.meetingId && validMeetingIds.has(payload.meetingId) ? payload.meetingId : '';
  const meetingTitle = (payload.meetingTitle.trim() || 'General Follow-up').slice(0, 140);
  const subject = payload.subject.trim().slice(0, 200);
  const recipients = (payload.recipients || '').trim().slice(0, 300);
  const tone: EmailTone = ['executive', 'collaborative', 'action_focused'].includes(payload.tone)
    ? payload.tone
    : 'executive';
  const body = payload.body.trim().slice(0, 12000);

  if (!subject || !body) {
    throw new Error('Email subject and body are required.');
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'emails', id), {
    id,
    userId: uid,
    meetingId,
    meetingTitle,
    subject,
    recipients,
    tone,
    body,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Email draft saved',
    category: 'email',
    detail: `Saved draft "${subject}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/emails/${id}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id,
    meetingId,
    meetingTitle,
    subject,
    recipients,
    tone,
    body,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateEmailDoc(
  uid: string,
  emailId: string,
  currentDraft: EmailDraftRecord,
  payload: Partial<EmailDraftRecord>
): Promise<EmailDraftRecord> {
  const path = `users/${uid}/emails/${emailId}`;
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  const nextDraft: EmailDraftRecord = {
    ...currentDraft,
    updatedAt: new Date().toISOString(),
  };

  if (typeof payload.subject === 'string' && payload.subject.trim()) {
    nextDraft.subject = payload.subject.trim().slice(0, 200);
    updates.subject = nextDraft.subject;
  }
  if (typeof payload.recipients === 'string') {
    nextDraft.recipients = payload.recipients.trim().slice(0, 300);
    updates.recipients = nextDraft.recipients;
  }
  if (typeof payload.body === 'string' && payload.body.trim()) {
    nextDraft.body = payload.body.trim().slice(0, 12000);
    updates.body = nextDraft.body;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'emails', emailId), updates);
  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Email draft updated',
    category: 'email',
    detail: `Updated draft "${nextDraft.subject}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return nextDraft;
}

export async function deleteEmailDoc(uid: string, emailId: string, subject: string): Promise<void> {
  const path = `users/${uid}/emails/${emailId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'emails', emailId));
  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Email draft deleted',
    category: 'email',
    detail: `Deleted draft "${subject || emailId}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReportDoc(
  uid: string,
  payload: Omit<ReportRecord, 'id' | 'createdAt'>,
  validMeetingIds: Set<string>
): Promise<ReportRecord> {
  const id = makeDocId('rpt');
  const title = (payload.title.trim() || 'WorkPilot Operational Report').slice(0, 200);
  const executiveSummary = (payload.executiveSummary.trim() || 'Operational summary').slice(0, 4000);
  const meetingId = payload.meetingId && validMeetingIds.has(payload.meetingId) ? payload.meetingId : '';
  const sections = (payload.sections || []).slice(0, 20).map((s) => ({
    heading: String(s.heading || 'Summary').trim().slice(0, 140),
    bullets: Array.isArray(s.bullets)
      ? s.bullets.map((b) => String(b).trim().slice(0, 400)).filter(Boolean).slice(0, 25)
      : [],
  }));

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'reports', id), {
    id,
    userId: uid,
    type: payload.type,
    title,
    executiveSummary,
    sections,
    metricsSnapshot: payload.metricsSnapshot,
    meetingId,
    createdAt: serverTimestamp(),
  });

  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Report generated',
    category: 'report',
    detail: `Generated "${title}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/reports/${id}`);
  }

  return {
    id,
    type: payload.type,
    title,
    executiveSummary,
    sections,
    metricsSnapshot: payload.metricsSnapshot,
    meetingId: meetingId || undefined,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteReportDoc(uid: string, reportId: string, reportTitle: string): Promise<void> {
  const path = `users/${uid}/reports/${reportId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'reports', reportId));
  const actId = makeDocId('act');
  batch.set(doc(db, 'users', uid, 'activity', actId), {
    id: actId,
    userId: uid,
    action: 'Report deleted',
    category: 'report',
    detail: `Deleted "${reportTitle || reportId}"`.slice(0, 400),
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
