import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import type {
  ActionItemDraft,
  EmailTone,
  MeetingIntelligenceScore,
  MeetingRecord,
  MeetingRisk,
  ReportMetricsSnapshot,
  ReportType,
  RiskCategory,
  RiskSource,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  WorkspaceData,
} from './src/types/workpilot';
import { requireVerifiedAuth, type AuthenticatedRequest } from './server/auth';
import {
  analyzeMeetingTranscript,
  generateBusinessReport,
  generateFollowUpEmail,
  queryWorkspaceAssistant,
  transcribeMeetingAudio,
} from './server/gemini';

const PORT = Number(process.env.PORT || 3000);

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const inFlightRequests = new Map<string, number>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  // Prune expired buckets opportunistically to prevent unbounded memory growth
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function makeRequestFingerprint(userId: string, route: string, payload: string): string {
  const digest = crypto.createHash('sha256').update(payload).digest('hex').slice(0, 24);
  return `${userId}:${route}:${digest}`;
}

function acquireInFlight(fingerprint: string, ttlMs = 50_000): boolean {
  const now = Date.now();
  const expiresAt = inFlightRequests.get(fingerprint);
  if (expiresAt && now < expiresAt) {
    return false;
  }
  if (inFlightRequests.size > 500) {
    for (const [k, v] of inFlightRequests.entries()) {
      if (now > v) inFlightRequests.delete(k);
    }
  }
  inFlightRequests.set(fingerprint, now + ttlMs);
  return true;
}

function releaseInFlight(fingerprint: string): void {
  inFlightRequests.delete(fingerprint);
}

function sendSafeError(res: Response, err: unknown, fallbackMessage: string): void {
  const status = (err as { statusCode?: number })?.statusCode || 500;
  const safeStatuses = new Set([400, 401, 403, 409, 429, 502, 503, 504]);
  const httpStatus = safeStatuses.has(status) ? status : 500;
  const message =
    httpStatus < 500 || (err as { statusCode?: number })?.statusCode
      ? err instanceof Error && err.message
        ? err.message
        : fallbackMessage
      : fallbackMessage;
  res.status(httpStatus).json({ error: message });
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

function sanitizeMeetingInput(raw: unknown, includeTranscript = false): MeetingRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const id = typeof m.id === 'string' ? m.id.trim().slice(0, 128) : '';
  const title = typeof m.title === 'string' ? m.title.trim().slice(0, 140) : '';
  const summary = typeof m.summary === 'string' ? m.summary.trim().slice(0, 4000) : '';
  if (!id || !title || !summary) return null;

  const actionItems: ActionItemDraft[] = Array.isArray(m.actionItems)
    ? m.actionItems
        .filter((a) => a && typeof (a as ActionItemDraft).title === 'string')
        .slice(0, 50)
        .map((a: ActionItemDraft, idx) => ({
          id: typeof a.id === 'string' && a.id.trim() ? a.id.trim().slice(0, 128) : `act_${idx}`,
          title: String(a.title).trim().slice(0, 200),
          owner: String(a.owner || 'Not Specified').trim().slice(0, 80),
          deadline: String(a.deadline || 'Not Specified').trim().slice(0, 40),
          priority: (['low', 'medium', 'high', 'urgent'].includes(a.priority)
            ? a.priority
            : 'medium') as TaskPriority,
          ...(typeof a.priorityReason === 'string' && a.priorityReason.trim()
            ? { priorityReason: a.priorityReason.trim().slice(0, 280) }
            : {}),
          approved: Boolean(a.approved ?? true),
        }))
    : [];

  const risks: MeetingRisk[] = Array.isArray(m.risks)
    ? m.risks
        .filter((r) => r && typeof (r as MeetingRisk).description === 'string')
        .slice(0, 30)
        .map((r: MeetingRisk) => ({
          description: String(r.description).trim().slice(0, 300),
          severity: (['low', 'medium', 'high'].includes(r.severity) ? r.severity : 'medium') as
            | 'low'
            | 'medium'
            | 'high',
          ...(r.category && VALID_RISK_CATEGORIES.has(r.category) ? { category: r.category } : {}),
          ...(r.source === 'explicit' || r.source === 'inferred'
            ? { source: r.source as RiskSource }
            : {}),
          ...(typeof r.evidence === 'string' && r.evidence.trim()
            ? { evidence: r.evidence.trim().slice(0, 400) }
            : {}),
          ...(typeof r.recommendedAction === 'string' && r.recommendedAction.trim()
            ? { recommendedAction: r.recommendedAction.trim().slice(0, 320) }
            : {}),
        }))
    : [];

  const sanitizeRubric = (val: unknown) => {
    if (!val || typeof val !== 'object') return null;
    const item = val as Record<string, unknown>;
    const num = Number(item.score);
    if (!Number.isFinite(num)) return null;
    return {
      score: Math.max(0, Math.min(20, Math.round(num))),
      maxScore: 20 as const,
      explanation: typeof item.explanation === 'string' ? item.explanation.trim().slice(0, 320) : '',
    };
  };

  let intelligenceScore: MeetingIntelligenceScore | undefined;
  if (m.intelligenceScore && typeof m.intelligenceScore === 'object' && !Array.isArray(m.intelligenceScore)) {
    const rawScore = m.intelligenceScore as Record<string, unknown>;
    const clarityOfObjectives = sanitizeRubric(rawScore.clarityOfObjectives);
    const clearDecisions = sanitizeRubric(rawScore.clearDecisions);
    const assignedResponsibilities = sanitizeRubric(rawScore.assignedResponsibilities);
    const definedDeadlines = sanitizeRubric(rawScore.definedDeadlines);
    const resolutionOfPoints = sanitizeRubric(rawScore.resolutionOfPoints);
    if (clarityOfObjectives && clearDecisions && assignedResponsibilities && definedDeadlines && resolutionOfPoints) {
      intelligenceScore = {
        total:
          clarityOfObjectives.score +
          clearDecisions.score +
          assignedResponsibilities.score +
          definedDeadlines.score +
          resolutionOfPoints.score,
        clarityOfObjectives,
        clearDecisions,
        assignedResponsibilities,
        definedDeadlines,
        resolutionOfPoints,
        improvementSuggestions: Array.isArray(rawScore.improvementSuggestions)
          ? rawScore.improvementSuggestions
              .map((s) => String(s).trim().slice(0, 260))
              .filter(Boolean)
              .slice(0, 8)
          : [],
        isAiEstimate: true,
      };
    }
  }

  return {
    id,
    title,
    date: typeof m.date === 'string' ? m.date.trim().slice(0, 30) : '',
    department: typeof m.department === 'string' ? m.department.trim().slice(0, 80) : 'Not Specified',
    rawTranscript:
      includeTranscript && typeof m.rawTranscript === 'string' ? m.rawTranscript.slice(0, 8000) : '',
    summary,
    participants: Array.isArray(m.participants)
      ? m.participants.map((p) => String(p).trim().slice(0, 80)).filter(Boolean).slice(0, 40)
      : [],
    topics: Array.isArray(m.topics)
      ? m.topics.map((t) => String(t).trim().slice(0, 200)).filter(Boolean).slice(0, 40)
      : [],
    decisions: Array.isArray(m.decisions)
      ? m.decisions.map((d) => String(d).trim().slice(0, 400)).filter(Boolean).slice(0, 50)
      : [],
    actionItems,
    unresolvedQuestions: Array.isArray(m.unresolvedQuestions)
      ? m.unresolvedQuestions.map((q) => String(q).trim().slice(0, 400)).filter(Boolean).slice(0, 50)
      : [],
    risks,
    followUpActions: Array.isArray(m.followUpActions)
      ? m.followUpActions.map((f) => String(f).trim().slice(0, 300)).filter(Boolean).slice(0, 30)
      : [],
    ...(intelligenceScore ? { intelligenceScore } : {}),
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : '',
    updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : '',
  };
}

function sanitizeWorkspaceInput(raw: unknown, includeTranscript = false): WorkspaceData {
  const ws = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const meetings: MeetingRecord[] = Array.isArray(ws.meetings)
    ? ws.meetings
        .map((item) => sanitizeMeetingInput(item, includeTranscript))
        .filter((m): m is MeetingRecord => m !== null)
        .slice(0, 50)
    : [];

  const tasks: TaskRecord[] = Array.isArray(ws.tasks)
    ? ws.tasks
        .filter((t) => t && typeof (t as TaskRecord).title === 'string')
        .slice(0, 150)
        .map((t: TaskRecord, idx) => ({
          id: typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 128) : `tsk_${idx}`,
          title: String(t.title).trim().slice(0, 200),
          description: String(t.description || '').trim().slice(0, 1200),
          owner: String(t.owner || 'Not Specified').trim().slice(0, 80),
          deadline: String(t.deadline || 'Not Specified').trim().slice(0, 40),
          priority: (['low', 'medium', 'high', 'urgent'].includes(t.priority)
            ? t.priority
            : 'medium') as TaskPriority,
          status: (['todo', 'in_progress', 'completed'].includes(t.status)
            ? t.status
            : 'todo') as TaskStatus,
          sourceMeetingId:
            typeof t.sourceMeetingId === 'string' ? t.sourceMeetingId.slice(0, 128) : undefined,
          sourceMeetingTitle:
            typeof t.sourceMeetingTitle === 'string' ? t.sourceMeetingTitle.slice(0, 140) : undefined,
          createdAt: typeof t.createdAt === 'string' ? t.createdAt : '',
          updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : '',
        }))
    : [];

  return {
    meetings,
    tasks,
    emailDrafts: Array.isArray(ws.emailDrafts) ? (ws.emailDrafts.slice(0, 50) as WorkspaceData['emailDrafts']) : [],
    reports: Array.isArray(ws.reports) ? (ws.reports.slice(0, 50) as WorkspaceData['reports']) : [],
    activityLogs: [],
    settings: {
      theme: 'dark',
      defaultEmailTone: 'executive',
      organizationName: 'My Workspace',
    },
  };
}

function computeReportMetrics(workspace: WorkspaceData): ReportMetricsSnapshot {
  const totalTasks = workspace.tasks.length;
  const todoTasks = workspace.tasks.filter((t) => t.status === 'todo').length;
  const inProgressTasks = workspace.tasks.filter((t) => t.status === 'in_progress').length;
  const completedTasks = workspace.tasks.filter((t) => t.status === 'completed').length;
  const highPriorityOpen = workspace.tasks.filter(
    (t) => t.status !== 'completed' && (t.priority === 'high' || t.priority === 'urgent')
  ).length;
  return {
    totalMeetings: workspace.meetings.length,
    totalTasks,
    todoTasks,
    inProgressTasks,
    completedTasks,
    completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    highPriorityOpen,
    emailDraftsCount: workspace.emailDrafts.length,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    next();
  });
  app.use('/api', (_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '8mb' }));
  app.use((err: { type?: string; status?: number }, _req: Request, res: Response, next: express.NextFunction) => {
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'Request payload exceeds the allowed size limit.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'WorkPilot AI', auth: 'firebase', database: 'firestore' });
  });

  // ---------------------------------------------------------------------------
  // Protected Gemini AI Routes (Verified Firebase ID Token Required)
  // ---------------------------------------------------------------------------

  app.post('/api/ai/analyze-meeting', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.firebaseUser!.uid;
      if (!checkRateLimit(`ai_${userId}`, 25, 60_000)) {
        res.status(429).json({ error: 'AI rate limit reached. Please wait a minute.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
      const date = typeof req.body?.date === 'string' ? req.body.date.trim().slice(0, 30) : 'Not Specified';
      const department =
        typeof req.body?.department === 'string' && req.body.department.trim()
          ? req.body.department.trim().slice(0, 80)
          : 'Not Specified';
      const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';

      if (transcript.includes('\u0000')) {
        res.status(400).json({ error: 'Transcript contains invalid binary characters.' });
        return;
      }
      if (transcript.length < 20) {
        res.status(400).json({ error: 'Transcript must be at least 20 characters for meaningful analysis.' });
        return;
      }
      if (transcript.length > 100_000) {
        res.status(400).json({ error: 'Transcript exceeds the 100,000 character limit.' });
        return;
      }

      const fingerprint = makeRequestFingerprint(userId, 'analyze-meeting', `${title}|${date}|${department}|${transcript}`);
      if (!acquireInFlight(fingerprint)) {
        res.status(409).json({ error: 'This exact transcript is already being analyzed. Please wait a moment.' });
        return;
      }

      try {
        const analysis = await analyzeMeetingTranscript(
          title,
          date || 'Not Specified',
          department,
          transcript
        );
        res.json({ analysis });
      } finally {
        releaseInFlight(fingerprint);
      }
    } catch (err) {
      sendSafeError(res, err, 'Meeting analysis failed. Please retry.');
    }
  });

  app.post('/api/ai/transcribe-audio', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.firebaseUser!.uid;
      if (!checkRateLimit(`ai_${userId}`, 15, 60_000)) {
        res.status(429).json({ error: 'AI rate limit reached. Please wait a minute.' });
        return;
      }

      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';

      if (!audioBase64) {
        res.status(400).json({ error: 'No recorded audio payload received.' });
        return;
      }
      if (audioBase64.length > 7_500_000) {
        res.status(400).json({ error: 'Audio recording is too large. Keep live segments under ~5MB.' });
        return;
      }
      const allowedAudioMimes = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp3'];
      const baseMime = mimeType.split(';')[0].toLowerCase();
      if (!allowedAudioMimes.includes(baseMime)) {
        res.status(400).json({ error: `Unsupported audio format: ${baseMime}` });
        return;
      }

      if (!/^[A-Za-z0-9+/=\s]+$/.test(audioBase64)) {
        res.status(400).json({ error: 'Invalid audio payload encoding.' });
        return;
      }

      const transcript = await transcribeMeetingAudio(audioBase64, baseMime);
      res.json({ transcript });
    } catch (err) {
      sendSafeError(res, err, 'Audio transcription failed. Please retry.');
    }
  });

  app.post('/api/ai/draft-email', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.firebaseUser!.uid;
      if (!checkRateLimit(`ai_${userId}`, 25, 60_000)) {
        res.status(429).json({ error: 'AI rate limit reached. Please wait a minute.' });
        return;
      }

      const meeting = sanitizeMeetingInput(req.body?.meeting);
      if (!meeting) {
        res.status(400).json({ error: 'Please select a valid saved meeting.' });
        return;
      }

      const tone: EmailTone = ['executive', 'collaborative', 'action_focused'].includes(req.body?.tone)
        ? req.body.tone
        : 'executive';
      const recipientContext =
        typeof req.body?.recipientContext === 'string' ? req.body.recipientContext.trim().slice(0, 300) : '';

      const fingerprint = makeRequestFingerprint(userId, 'draft-email', `${meeting.id}|${tone}|${recipientContext}`);
      if (!acquireInFlight(fingerprint)) {
        res.status(409).json({ error: 'An identical email draft request is already in progress. Please wait.' });
        return;
      }

      try {
        const draft = await generateFollowUpEmail(meeting, tone, recipientContext);
        res.json({ draft });
      } finally {
        releaseInFlight(fingerprint);
      }
    } catch (err) {
      sendSafeError(res, err, 'Email drafting failed. Please retry.');
    }
  });

  app.post('/api/ai/generate-report', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.firebaseUser!.uid;
      if (!checkRateLimit(`ai_${userId}`, 20, 60_000)) {
        res.status(429).json({ error: 'AI rate limit reached. Please wait a minute.' });
        return;
      }

      const type: ReportType = ['meeting', 'task_progress', 'weekly_summary'].includes(req.body?.type)
        ? req.body.type
        : 'weekly_summary';
      const workspace = sanitizeWorkspaceInput(req.body?.workspace);
      const selectedMeeting = sanitizeMeetingInput(req.body?.selectedMeeting) || undefined;

      if (type === 'meeting' && !selectedMeeting) {
        res.status(400).json({ error: 'Please select a meeting for a Meeting Report.' });
        return;
      }

      const metrics = computeReportMetrics(workspace);
      const fingerprint = makeRequestFingerprint(userId, 'generate-report', `${type}|${selectedMeeting?.id || ''}|${metrics.totalMeetings}|${metrics.totalTasks}`);
      if (!acquireInFlight(fingerprint)) {
        res.status(409).json({ error: 'This report is already being generated. Please wait.' });
        return;
      }

      try {
        const report = await generateBusinessReport(type, workspace, metrics, selectedMeeting);
        res.json({ report });
      } finally {
        releaseInFlight(fingerprint);
      }
    } catch (err) {
      sendSafeError(res, err, 'Report generation failed. Please retry.');
    }
  });

  app.post('/api/ai/assistant', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.firebaseUser!.uid;
      if (!checkRateLimit(`ai_${userId}`, 30, 60_000)) {
        res.status(429).json({ error: 'AI rate limit reached. Please wait a minute.' });
        return;
      }

      const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 2000) : '';
      if (!question) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }

      const history = Array.isArray(req.body?.history)
        ? req.body.history
            .filter(
              (m: unknown) =>
                m &&
                ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant') &&
                typeof (m as { content?: string }).content === 'string'
            )
            .slice(-6)
            .map((m: { role: 'user' | 'assistant'; content: string }) => ({
              role: m.role,
              content: m.content.slice(0, 2000),
            }))
        : [];

      const workspace = sanitizeWorkspaceInput(req.body?.workspace, true);
      const clientDate =
        typeof req.body?.clientDate === 'string' ? req.body.clientDate.trim().slice(0, 30) : undefined;
      const clientTimezone =
        typeof req.body?.clientTimezone === 'string'
          ? req.body.clientTimezone.trim().slice(0, 60)
          : undefined;
      const fingerprint = makeRequestFingerprint(userId, 'assistant', question);
      if (!acquireInFlight(fingerprint)) {
        res.status(409).json({ error: 'Your previous identical question is still processing. Please wait.' });
        return;
      }

      try {
        const reply = await queryWorkspaceAssistant(question, workspace, history, clientDate, clientTimezone);
        res.json(reply);
      } finally {
        releaseInFlight(fingerprint);
      }
    } catch (err) {
      sendSafeError(res, err, 'Assistant request failed. Please retry.');
    }
  });

  // Return clean JSON 404 for unknown API paths instead of SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Final safe error handler so unexpected errors never leak stack traces or server paths
  app.use((_err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    res.status(500).json({ error: 'An unexpected server error occurred. Please retry.' });
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving (Vite dev middleware or production static build)
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WorkPilot AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WorkPilot AI server:', err);
  process.exit(1);
});
