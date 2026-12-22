import type {
  AssistantCitation,
  EmailTone,
  MeetingRecord,
  ReportMetricsSnapshot,
  ReportSection,
  ReportType,
  WorkspaceData,
} from '../types/workpilot';
import type { MeetingAnalysisResult } from '../../server/gemini';
import { auth } from './firebase';

const inFlightRequests = new Map<string, Promise<unknown>>();

export function normalizeTranscriptForMatch(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

function buildClientRequestKey(uid: string, path: string, body: unknown): string {
  try {
    const serialized = JSON.stringify(body) || '';
    // Fast non-cryptographic FNV-1a 32-bit hash for client-side in-flight dedupe key
    let hash = 2166136261;
    for (let i = 0; i < serialized.length; i += 1) {
      hash ^= serialized.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `${uid}:${path}:${serialized.length}:${(hash >>> 0).toString(16)}`;
  } catch {
    return `${uid}:${path}:${Date.now()}`;
  }
}

async function aiRequest<T>(path: string, body: unknown): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to use live Gemini AI features.');
  }

  const dedupeKey = buildClientRequestKey(currentUser.uid, path, body);
  const existing = inFlightRequests.get(dedupeKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const task = (async (): Promise<T> => {
    const idToken = await currentUser.getIdToken();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 52_000);

    let response: Response;
    try {
      response = await fetch(path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(
          'Gemini AI request timed out after 52 seconds. Please retry—no fake or partial results were saved.'
        );
      }
      throw new Error('Network error while contacting Gemini AI. Check your connection and retry.');
    } finally {
      window.clearTimeout(timer);
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;

    if (!response.ok) {
      let message: string;
      if (response.status === 401) {
        message = 'Your session expired. Please sign in again.';
      } else if (response.status === 429) {
        message =
          data?.error ||
          'Gemini AI free-tier quota or rate limit reached. Please wait a moment before retrying, or open previously saved analyses in Meeting History. No fake results were generated.';
      } else if (response.status === 409) {
        message =
          data?.error ||
          'An identical AI request is already running. Please wait for it to finish.';
      } else {
        message = data?.error || `Request failed with status ${response.status}. Please retry.`;
      }
      const err = new Error(message) as Error & { status?: number; code?: string };
      err.status = response.status;
      err.code = data?.code;
      throw err;
    }

    return data as T;
  })();

  inFlightRequests.set(dedupeKey, task);
  try {
    return await task;
  } finally {
    if (inFlightRequests.get(dedupeKey) === task) {
      inFlightRequests.delete(dedupeKey);
    }
  }
}

function validateMeetingAnalysisClient(raw: unknown): MeetingAnalysisResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Meeting analysis failed schema validation: unexpected response format.');
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.summary !== 'string' || !obj.summary.trim()) {
    throw new Error('Meeting analysis failed schema validation: missing executive summary.');
  }
  const arrayKeys = [
    'participants',
    'topics',
    'decisions',
    'actionItems',
    'unresolvedQuestions',
    'risks',
    'followUpActions',
  ] as const;
  for (const key of arrayKeys) {
    if (!Array.isArray(obj[key])) {
      throw new Error(`Meeting analysis failed schema validation: invalid "${key}" list.`);
    }
  }
  return obj as unknown as MeetingAnalysisResult;
}

export const aiApi = {
  async analyzeMeeting(payload: {
    title: string;
    date: string;
    department: string;
    transcript: string;
  }) {
    const res = await aiRequest<{ analysis: unknown }>('/api/ai/analyze-meeting', payload);
    return { analysis: validateMeetingAnalysisClient(res?.analysis) };
  },
  transcribeAudio(audioBase64: string, mimeType: string) {
    return aiRequest<{ transcript: string }>('/api/ai/transcribe-audio', {
      audioBase64,
      mimeType,
    });
  },
  draftEmail(meeting: MeetingRecord, tone: EmailTone, recipientContext: string) {
    return aiRequest<{ draft: { subject: string; recipients: string; body: string } }>(
      '/api/ai/draft-email',
      {
        meeting,
        tone,
        recipientContext,
      }
    );
  },
  generateReport(
    type: ReportType,
    workspace: Pick<WorkspaceData, 'meetings' | 'tasks' | 'emailDrafts'>,
    metrics: ReportMetricsSnapshot,
    selectedMeeting?: MeetingRecord
  ) {
    return aiRequest<{
      report: { title: string; executiveSummary: string; sections: ReportSection[] };
    }>('/api/ai/generate-report', {
      type,
      workspace,
      metrics,
      selectedMeeting,
    });
  },
  askAssistant(
    question: string,
    workspace: Pick<WorkspaceData, 'meetings' | 'tasks' | 'emailDrafts' | 'reports'>,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    clientDate?: string,
    clientTimezone?: string
  ) {
    return aiRequest<{ answer: string; citations: AssistantCitation[]; missingInfo: string[] }>(
      '/api/ai/assistant',
      {
        question,
        workspace,
        history,
        clientDate,
        clientTimezone,
      }
    );
  },
};
