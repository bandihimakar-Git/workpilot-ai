export type ThemeMode = 'dark' | 'light';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in_progress' | 'completed';
export type EmailTone = 'executive' | 'collaborative' | 'action_focused';
export type ReportType = 'meeting' | 'task_progress' | 'weekly_summary';
export type ActivityCategory = 'meeting' | 'task' | 'email' | 'report' | 'assistant' | 'account';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  emailVerified: boolean;
  createdAt: string;
}

export type RiskCategory =
  | 'project_delay'
  | 'unresolved_decision'
  | 'missing_responsibility'
  | 'resource_limitation'
  | 'deadline_conflict'
  | 'dependency_blocker'
  | 'other';

export type RiskSource = 'explicit' | 'inferred';

export interface ActionItemDraft {
  id: string;
  title: string;
  owner: string;
  deadline: string;
  priority: TaskPriority;
  priorityReason?: string;
  approved: boolean;
  convertedTaskId?: string;
}

export interface MeetingRisk {
  description: string;
  severity: 'low' | 'medium' | 'high';
  category?: RiskCategory;
  source?: RiskSource;
  evidence?: string;
  recommendedAction?: string;
}

export interface IntelligenceRubricItem {
  score: number;
  maxScore: 20;
  explanation: string;
}

export interface MeetingIntelligenceScore {
  total: number;
  clarityOfObjectives: IntelligenceRubricItem;
  clearDecisions: IntelligenceRubricItem;
  assignedResponsibilities: IntelligenceRubricItem;
  definedDeadlines: IntelligenceRubricItem;
  resolutionOfPoints: IntelligenceRubricItem;
  improvementSuggestions: string[];
  isAiEstimate: true;
}

export interface MeetingRecord {
  id: string;
  title: string;
  date: string;
  department: string;
  rawTranscript: string;
  summary: string;
  participants: string[];
  topics: string[];
  decisions: string[];
  actionItems: ActionItemDraft[];
  unresolvedQuestions: string[];
  risks: MeetingRisk[];
  followUpActions: string[];
  intelligenceScore?: MeetingIntelligenceScore;
  createdAt: string;
  updatedAt: string;
}

export interface SubTaskRecord {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskRecord {
  id: string;
  title: string;
  description: string;
  owner: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  goalLabel?: string;
  tags?: string[];
  subtasks?: SubTaskRecord[];
  sourceMeetingId?: string;
  sourceMeetingTitle?: string;
  sourceActionItemId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailDraftRecord {
  id: string;
  meetingId: string;
  meetingTitle: string;
  subject: string;
  recipients: string;
  tone: EmailTone;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReportSection {
  heading: string;
  bullets: string[];
}

export interface ReportMetricsSnapshot {
  totalMeetings: number;
  totalTasks: number;
  todoTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  completionRate: number;
  highPriorityOpen: number;
  emailDraftsCount: number;
}

export interface ReportRecord {
  id: string;
  type: ReportType;
  title: string;
  executiveSummary: string;
  sections: ReportSection[];
  metricsSnapshot: ReportMetricsSnapshot;
  meetingId?: string;
  createdAt: string;
}

export interface ActivityRecord {
  id: string;
  action: string;
  category: ActivityCategory;
  detail: string;
  timestamp: string;
}

export interface WorkspaceSettings {
  theme: ThemeMode;
  defaultEmailTone: EmailTone;
  organizationName: string;
}

export interface WorkspaceData {
  meetings: MeetingRecord[];
  tasks: TaskRecord[];
  emailDrafts: EmailDraftRecord[];
  reports: ReportRecord[];
  activityLogs: ActivityRecord[];
  settings: WorkspaceSettings;
}

export interface AssistantCitation {
  type: 'meeting' | 'task';
  id: string;
  title: string;
  evidence?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: AssistantCitation[];
  missingInfo?: string[];
  timestamp: string;
}

export type WorkspaceSection =
  | 'dashboard'
  | 'new-meeting'
  | 'meeting-history'
  | 'tasks'
  | 'analytics'
  | 'risk-center'
  | 'compare'
  | 'email-assistant'
  | 'reports'
  | 'ai-assistant'
  | 'activity'
  | 'settings'
  | 'profile';
