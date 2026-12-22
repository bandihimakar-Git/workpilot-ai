import React, { useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Loader2, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { downloadReportCsv, downloadReportPdf } from '../../lib/exportUtils';
import type { ReportType } from '../../types/workpilot';

export function ReportsView() {
  const { workspace, isDemoMode, generateReport, deleteReport } = useWorkspace();

  const meetings = workspace?.meetings ?? [];
  const reports = workspace?.reports ?? [];

  const [reportType, setReportType] = useState<ReportType>('weekly_summary');
  const [selectedMeetingId, setSelectedMeetingId] = useState(meetings[0]?.id || '');
  const [selectedReportId, setSelectedReportId] = useState(reports[0]?.id || '');
  const [generating, setGenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedMeetingId && meetings.length > 0) {
      setSelectedMeetingId(meetings[0].id);
    }
  }, [meetings, selectedMeetingId]);

  const activeReport = reports.find((r) => r.id === selectedReportId) || reports[0] || null;

  const handleGenerate = async () => {
    setError(null);
    setNotice(null);
    if (reportType === 'meeting' && !selectedMeetingId) {
      setError('Please select a meeting to generate a Meeting Report.');
      return;
    }
    setGenerating(true);
    try {
      const created = await generateReport(
        reportType,
        reportType === 'meeting' ? selectedMeetingId : undefined
      );
      setSelectedReportId(created.id);
      setNotice(
        isDemoMode
          ? 'Sample report generated in Demo Mode.'
          : 'Report generated and saved to your private workspace.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeReport) return;
    setError(null);
    setNotice(null);
    setDownloadingPdf(true);
    try {
      await downloadReportPdf(activeReport);
      setNotice('PDF report download started.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export PDF report.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!activeReport) return;
    setError(null);
    try {
      downloadReportCsv(activeReport);
      setNotice('CSV report download started.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export CSV report.');
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    setError(null);
    setNotice(null);
    try {
      await deleteReport(reportId);
      if (selectedReportId === reportId) setSelectedReportId('');
      setConfirmDeleteId(null);
      setNotice('Report deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete report.');
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Reports &amp; Executive Summaries
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate meeting reports, task progress reports, and weekly summaries from your actual workspace records with PDF and CSV export.
        </p>
      </div>

      {/* Generator Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]">
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Report Type
            </label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            >
              <option value="weekly_summary">Weekly Productivity Summary</option>
              <option value="task_progress">Task Progress Report</option>
              <option value="meeting">Meeting Report</option>
            </select>
          </div>

          {reportType === 'meeting' && (
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Select Meeting
              </label>
              <select
                value={selectedMeetingId}
                onChange={(e) => setSelectedMeetingId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              >
                {meetings.length === 0 ? (
                  <option value="">No saved meetings</option>
                ) : (
                  meetings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.date})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div className={reportType === 'meeting' ? 'md:col-span-3' : 'md:col-span-8 flex justify-end'}>
            <button
              type="button"
              disabled={generating || (reportType === 'meeting' && meetings.length === 0)}
              onClick={handleGenerate}
              className="inline-flex w-full md:w-auto items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
              <span>
                {generating
                  ? 'Generating...'
                  : isDemoMode
                  ? 'Generate Sample Report (Demo)'
                  : 'Generate with Gemini'}
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            {error}
          </div>
        )}
        {notice && !error && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
          >
            {notice}
          </div>
        )}
      </div>

      {/* Saved Reports View */}
      {reports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-[#11182C]">
          <p className="text-base font-semibold text-slate-900 dark:text-white">No reports generated yet</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Choose a report type above to build a structured summary and export PDF or CSV.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {reports.map((rpt) => (
              <div
                key={rpt.id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-4 ${
                  activeReport?.id === rpt.id
                    ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/25'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#11182C]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedReportId(rpt.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {rpt.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="capitalize">{rpt.type.replace('_', ' ')}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono">{new Date(rpt.createdAt).toLocaleDateString()}</span>
                  </p>
                </button>
                {confirmDeleteId === rpt.id ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[11px] font-medium text-red-500 dark:text-red-400">Delete?</span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReport(rpt.id)}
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
                    onClick={() => setConfirmDeleteId(rpt.id)}
                    className="p-1.5 text-slate-400 hover:text-red-500"
                    aria-label="Delete report"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {activeReport && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-8 space-y-6">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-start">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {activeReport.title}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                    Generated {new Date(activeReport.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={() => void handleDownloadPdf()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
                  >
                    {downloadingPdf ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                    Download CSV
                  </button>
                </div>
              </div>

              {/* Metrics Snapshot */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Meetings', value: activeReport.metricsSnapshot.totalMeetings },
                  { label: 'Total Tasks', value: activeReport.metricsSnapshot.totalTasks },
                  { label: 'Completion', value: `${activeReport.metricsSnapshot.completionRate}%` },
                  { label: 'High/Urgent Open', value: activeReport.metricsSnapshot.highPriorityOpen },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#090D1A]"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Executive Summary
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {activeReport.executiveSummary}
                </p>
              </div>

              <div className="space-y-4">
                {activeReport.sections.map((section, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A]"
                  >
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {section.heading}
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {section.bullets.map((b, bi) => (
                        <li key={bi}>• {b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
