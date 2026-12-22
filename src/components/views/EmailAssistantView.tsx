import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Loader2, Mail, Save, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { downloadEmailDraftFile } from '../../lib/exportUtils';
import type { EmailTone } from '../../types/workpilot';

export function EmailAssistantView() {
  const {
    workspace,
    isDemoMode,
    generateEmailDraft,
    saveEmailDraft,
    updateEmailDraft,
    deleteEmailDraft,
    emailTargetMeetingId,
    setEmailTargetMeetingId,
    setActiveSection,
  } = useWorkspace();

  const meetings = workspace?.meetings ?? [];
  const drafts = workspace?.emailDrafts ?? [];

  const [selectedMeetingId, setSelectedMeetingId] = useState(meetings[0]?.id || '');
  const [tone, setTone] = useState<EmailTone>(workspace?.settings.defaultEmailTone || 'executive');
  const [recipients, setRecipients] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (emailTargetMeetingId && meetings.some((m) => m.id === emailTargetMeetingId)) {
      setSelectedMeetingId(emailTargetMeetingId);
      setActiveDraftId(null);
      setEmailTargetMeetingId(null);
    } else if (!selectedMeetingId && meetings.length > 0) {
      setSelectedMeetingId(meetings[0].id);
    }
  }, [emailTargetMeetingId, meetings, selectedMeetingId, setEmailTargetMeetingId]);

  const handleGenerate = async () => {
    if (!selectedMeetingId) {
      setError('Select a saved meeting first.');
      return;
    }
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const generated = await generateEmailDraft(selectedMeetingId, tone, recipients);
      setActiveDraftId(null);
      setSubject(generated.subject);
      setRecipients(generated.recipients);
      setBody(generated.body);
      setNotice('Draft prepared for review. Edit as needed before copying or downloading.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate email draft.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!subject.trim() || !body.trim()) {
      setError('Subject and email body are required.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const meeting = meetings.find((m) => m.id === selectedMeetingId);
      if (activeDraftId) {
        await updateEmailDraft(activeDraftId, {
          subject: subject.trim(),
          recipients: recipients.trim(),
          body: body.trim(),
        });
        setNotice('Saved draft changes.');
      } else {
        const saved = await saveEmailDraft({
          meetingId: selectedMeetingId || '',
          meetingTitle: meeting?.title || 'General Follow-up',
          subject: subject.trim(),
          recipients: recipients.trim(),
          tone,
          body: body.trim(),
        });
        setActiveDraftId(saved.id);
        setNotice('Email draft saved to workspace.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    const fullText = `To: ${recipients}\nSubject: ${subject}\n\n${body}`;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLoadDraft = (id: string) => {
    const d = drafts.find((x) => x.id === id);
    if (!d) return;
    setActiveDraftId(d.id);
    setSelectedMeetingId(d.meetingId);
    setTone(d.tone);
    setRecipients(d.recipients);
    setSubject(d.subject);
    setBody(d.body);
    setError(null);
    setNotice(null);
  };

  if (meetings.length === 0 && drafts.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-[#11182C]">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Analyze a meeting first to draft follow-up emails
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Follow-up emails use your confirmed meeting decisions and action items.
        </p>
        <button
          type="button"
          onClick={() => setActiveSection('new-meeting')}
          className="mt-5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
        >
          Analyze a Meeting
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Email Assistant
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate structured follow-up drafts from meeting records. Drafts are never sent automatically—copy or download when ready.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Generator & Saved Drafts Sidebar */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C] space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Generate from Meeting
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Source Meeting
              </label>
              <select
                value={selectedMeetingId}
                onChange={(e) => setSelectedMeetingId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              >
                {meetings.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.date})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as EmailTone)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              >
                <option value="executive">Executive Summary</option>
                <option value="collaborative">Collaborative Team Recap</option>
                <option value="action_focused">Action &amp; Deadline Focused</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Recipients (optional)
              </label>
              <input
                type="text"
                value={recipients}
                onChange={(e) => setRecipients(e.target.value)}
                placeholder="Leave blank to use meeting participants"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              />
            </div>

            <button
              type="button"
              disabled={generating || !selectedMeetingId}
              onClick={handleGenerate}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
              <span>
                {generating
                  ? 'Drafting...'
                  : isDemoMode
                  ? 'Generate Sample Draft (Demo)'
                  : 'Draft Follow-Up with Gemini'}
              </span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Saved Drafts ({drafts.length})
            </h3>
            {drafts.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No saved drafts yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-3 ${
                      activeDraftId === d.id
                        ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/25'
                        : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#090D1A]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadDraft(d.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {d.subject}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {d.meetingTitle}
                      </p>
                    </button>
                    {confirmDeleteId === d.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[11px] font-medium text-red-500 dark:text-red-400">Delete?</span>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteEmailDraft(d.id);
                            if (activeDraftId === d.id) setActiveDraftId(null);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded px-1.5 py-0.5 text-[11px] font-semibold bg-red-600 text-white hover:bg-red-500"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(d.id)}
                        className="p-1 text-slate-400 hover:text-red-500"
                        aria-label="Delete draft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Editor Canvas */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-8 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Manual review only · Not sent externally
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!subject || !body}
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  disabled={!subject || !body}
                  onClick={() => downloadEmailDraftFile({ subject, recipients, body })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .txt</span>
                </button>
                <button
                  type="button"
                  disabled={saving || !subject || !body}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Saving...' : activeDraftId ? 'Update Draft' : 'Save Draft'}</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-lg border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs text-cyan-900 dark:border-cyan-900/60 dark:bg-cyan-950/30 dark:text-cyan-200">
                {notice}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">To</label>
              <input
                type="text"
                value={recipients}
                onChange={(e) => setRecipients(e.target.value)}
                placeholder="Recipients"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject line"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Body</label>
              <textarea
                rows={13}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Select a meeting on the left and click Draft Follow-Up, or compose a draft manually..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
