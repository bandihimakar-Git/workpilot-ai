import React, { useState } from 'react';
import { AlertCircle, ArrowUpRight, Loader2, Send } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { AssistantMessage } from '../../types/workpilot';

const STARTER_QUESTIONS = [
  'What tasks are overdue?',
  'What decisions were made this week?',
  'Who is responsible for backend development?',
  'What are the major project risks?',
  'Which tasks have no assigned owner?',
];

export function AiAssistantView() {
  const { workspace, isDemoMode, askAssistant, setActiveSection, openMeetingInHistory } = useWorkspace();

  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meetingsCount = workspace?.meetings.length ?? 0;
  const tasksCount = workspace?.tasks.length ?? 0;

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: AssistantMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const reply = await askAssistant(
        trimmed,
        messages.map((m) => ({ role: m.role, content: m.content }))
      );
      const assistantMsg: AssistantMessage = {
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        content: reply.answer,
        citations: reply.citations,
        missingInfo: reply.missingInfo,
        timestamp: new Date().toISOString(),
      };
      setMessages([...nextHistory, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Workspace AI Assistant
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {isDemoMode
              ? 'Demo Mode – Sample Data: Precomputed local answers over synthetic meetings and tasks (no live Gemini API calls). Create a free account for live Gemini Q&A.'
              : 'Answers strictly using your authorized meetings and tasks, with source citations and missing-data indicators.'}
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {meetingsCount} meetings · {tasksCount} tasks indexed
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#11182C] flex flex-col min-h-[540px]">
        {/* Conversation Area */}
        <div className="flex-1 space-y-5 p-6 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="py-10 text-center max-w-xl mx-auto">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Ask anything about your workspace
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Responses are grounded exclusively in your own saved meetings and tasks. Missing details are flagged transparently.
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-violet-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-200'
                  }`}
                >
                  {isDemoMode && msg.role === 'assistant' && (
                    <p className="mb-1.5 text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                      Precomputed Demo Response · Not a live Gemini API call
                    </p>
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-800 space-y-2">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Referenced Workspace Records
                      </p>
                      <div className="space-y-2">
                        {msg.citations.map((c) => (
                          <div
                            key={`${c.type}-${c.id}`}
                            className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700/80 dark:bg-[#11182C]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                c.type === 'meeting'
                                  ? openMeetingInHistory(c.id)
                                  : setActiveSection('tasks')
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-violet-600 dark:text-slate-100 dark:hover:text-violet-400"
                            >
                              <span className="capitalize text-cyan-600 dark:text-cyan-400">{c.type}:</span>
                              <span className="max-w-[320px] truncate">{c.title}</span>
                              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </button>
                            {c.evidence && (
                              <p className="mt-1 border-l-2 border-violet-500/40 pl-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                                &ldquo;{c.evidence}&rdquo;
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {msg.missingInfo && msg.missingInfo.length > 0 && (
                    <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Missing Workspace Information</span>
                      </div>
                      <ul className="mt-1 space-y-0.5">
                        {msg.missingInfo.map((info, idx) => (
                          <li key={idx}>• {info}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
              <span>Checking your authorized workspace records...</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
            >
              {error}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="flex items-center gap-3 border-t border-slate-200 p-4 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about meeting decisions, task owners, deadlines, or risks..."
            className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
