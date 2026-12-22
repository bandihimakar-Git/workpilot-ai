import type { EmailDraftRecord, MeetingRecord, ReportRecord, TaskRecord } from '../types/workpilot';

function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

function triggerBlobDownload(filename: string, content: BlobPart, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Delay revocation briefly so mobile browsers finish reading the blob before cleanup
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'workpilot-export'
  );
}

export function downloadTasksCsv(tasks: TaskRecord[]): void {
  const headers = ['ID', 'Title', 'Owner', 'Priority', 'Status', 'Deadline', 'Source Meeting', 'Created At'];
  const rows = tasks.map((t) =>
    [
      t.id,
      t.title,
      t.owner,
      t.priority,
      t.status,
      t.deadline,
      t.sourceMeetingTitle || 'Manual',
      t.createdAt,
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  const csv = [headers.map(sanitizeCsvCell).join(','), ...rows].join('\r\n');
  triggerBlobDownload(`workpilot-tasks-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function downloadReportCsv(report: ReportRecord): void {
  const rows: string[] = [];
  rows.push(['Report Title', report.title].map(sanitizeCsvCell).join(','));
  rows.push(['Report Type', report.type].map(sanitizeCsvCell).join(','));
  rows.push(['Generated At', report.createdAt].map(sanitizeCsvCell).join(','));
  rows.push(['Executive Summary', report.executiveSummary].map(sanitizeCsvCell).join(','));
  rows.push('');
  rows.push(['Metric', 'Value'].map(sanitizeCsvCell).join(','));
  rows.push(['Total Meetings', report.metricsSnapshot.totalMeetings].map(sanitizeCsvCell).join(','));
  rows.push(['Total Tasks', report.metricsSnapshot.totalTasks].map(sanitizeCsvCell).join(','));
  rows.push(['To Do Tasks', report.metricsSnapshot.todoTasks].map(sanitizeCsvCell).join(','));
  rows.push(['In Progress Tasks', report.metricsSnapshot.inProgressTasks].map(sanitizeCsvCell).join(','));
  rows.push(['Completed Tasks', report.metricsSnapshot.completedTasks].map(sanitizeCsvCell).join(','));
  rows.push(['Completion Rate (%)', report.metricsSnapshot.completionRate].map(sanitizeCsvCell).join(','));
  rows.push(['Open High/Urgent Tasks', report.metricsSnapshot.highPriorityOpen].map(sanitizeCsvCell).join(','));
  rows.push('');
  rows.push(['Section', 'Item'].map(sanitizeCsvCell).join(','));
  for (const section of report.sections) {
    for (const bullet of section.bullets) {
      rows.push([section.heading, bullet].map(sanitizeCsvCell).join(','));
    }
  }

  triggerBlobDownload(`${safeSlug(report.title)}.csv`, rows.join('\r\n'), 'text/csv;charset=utf-8;');
}

export async function downloadReportPdf(report: ReportRecord): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('WORKPILOT AI  |  OPERATIONAL REPORT', margin, 34);
  const titleLines = doc.splitTextToSize(report.title, maxWidth);
  if (titleLines.length > 1) {
    doc.setFontSize(13);
    doc.text(titleLines.slice(0, 2), margin, 52);
  } else {
    doc.setFontSize(16);
    doc.text(titleLines[0] || report.title, margin, 58);
  }

  y = 114;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Report Type: ${report.type.replace('_', ' ').toUpperCase()}   •   Generated: ${new Date(report.createdAt).toLocaleString()}`, margin, y);
  y += 24;

  // Metrics summary strip
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, maxWidth, 52, 4, 4, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  const m = report.metricsSnapshot;
  doc.text(
    `Meetings: ${m.totalMeetings}    Tasks: ${m.totalTasks}    Completed: ${m.completedTasks} (${m.completionRate}%)    High/Urgent Open: ${m.highPriorityOpen}`,
    margin + 14,
    y + 30
  );
  y += 76;

  // Executive Summary
  ensureSpace(60);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Executive Summary', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(report.executiveSummary, maxWidth);
  for (const line of summaryLines) {
    ensureSpace(16);
    doc.text(line, margin, y);
    y += 15;
  }
  y += 12;

  // Sections
  for (const section of report.sections) {
    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(section.heading, margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    for (const bullet of section.bullets) {
      const wrapped = doc.splitTextToSize(`• ${bullet}`, maxWidth - 10);
      for (const line of wrapped) {
        ensureSpace(15);
        doc.text(line, margin + 6, y);
        y += 14;
      }
      y += 4;
    }
    y += 10;
  }

  doc.save(`${safeSlug(report.title)}.pdf`);
}

export function downloadEmailDraftFile(draft: Pick<EmailDraftRecord, 'subject' | 'recipients' | 'body'>): void {
  const content = [
    `To: ${draft.recipients || '(Recipients pending)'}`,
    `Subject: ${draft.subject}`,
    `X-WorkPilot-Notice: Draft prepared for manual review; not automatically sent.`,
    '',
    draft.body,
  ].join('\n');

  triggerBlobDownload(`${safeSlug(draft.subject)}.txt`, content, 'text/plain;charset=utf-8;');
}

export type ExportableMeeting = Pick<
  MeetingRecord,
  | 'title'
  | 'date'
  | 'department'
  | 'summary'
  | 'participants'
  | 'topics'
  | 'decisions'
  | 'actionItems'
  | 'unresolvedQuestions'
  | 'risks'
  | 'followUpActions'
> & {
  intelligenceScore?: MeetingRecord['intelligenceScore'];
};

function priorityDisplayLabel(p: string): string {
  switch (p) {
    case 'urgent':
      return 'CRITICAL';
    case 'high':
      return 'HIGH PRIORITY';
    case 'medium':
      return 'MEDIUM PRIORITY';
    default:
      return 'LOW PRIORITY';
  }
}

export function downloadMeetingAnalysisTxt(meeting: ExportableMeeting): void {
  const score = meeting.intelligenceScore;
  const scoreLines: string[] = score
    ? [
        `MEETING INTELLIGENCE SCORE (AI-estimated, not employee performance measurement)`,
        `---------------------------------------------------------------------------------`,
        `Total Score: ${score.total} / 100`,
        `• Clarity of objectives: ${score.clarityOfObjectives.score}/20 — ${score.clarityOfObjectives.explanation}`,
        `• Clear decisions: ${score.clearDecisions.score}/20 — ${score.clearDecisions.explanation}`,
        `• Assigned responsibilities: ${score.assignedResponsibilities.score}/20 — ${score.assignedResponsibilities.explanation}`,
        `• Defined deadlines: ${score.definedDeadlines.score}/20 — ${score.definedDeadlines.explanation}`,
        `• Resolution of discussion points: ${score.resolutionOfPoints.score}/20 — ${score.resolutionOfPoints.explanation}`,
        ...(score.improvementSuggestions.length
          ? [`Improvement Suggestions:`, ...score.improvementSuggestions.map((s) => `  - ${s}`)]
          : []),
        '',
      ]
    : [];

  const lines: string[] = [
    `WORKPILOT AI — MEETING ANALYSIS`,
    `==================================================`,
    `Title: ${meeting.title || 'Not Specified'}`,
    `Date: ${meeting.date || 'Not Specified'}`,
    `Department: ${meeting.department || 'Not Specified'}`,
    `Participants: ${meeting.participants.length ? meeting.participants.join(', ') : 'Not Specified'}`,
    '',
    ...scoreLines,
    `EXECUTIVE SUMMARY`,
    `-----------------`,
    meeting.summary || 'Not Specified',
    '',
    `DISCUSSION TOPICS`,
    `-----------------`,
    ...(meeting.topics.length ? meeting.topics.map((t) => `• ${t}`) : ['• Not Specified']),
    '',
    `KEY DECISIONS`,
    `-------------`,
    ...(meeting.decisions.length ? meeting.decisions.map((d) => `• ${d}`) : ['• Not Specified']),
    '',
    `ACTION ITEMS`,
    `------------`,
    ...(meeting.actionItems.length
      ? meeting.actionItems.map(
          (a, idx) =>
            `${idx + 1}. [${a.approved ? 'APPROVED' : 'EXCLUDED'}] ${a.title}\n   Owner: ${
              a.owner || 'Not Specified'
            } | Deadline: ${a.deadline || 'Not Specified'} | Priority: ${priorityDisplayLabel(a.priority)}${
              a.priorityReason ? `\n   Priority Rationale: ${a.priorityReason}` : ''
            }`
        )
      : ['• Not Specified']),
    '',
    `UNRESOLVED QUESTIONS`,
    `--------------------`,
    ...(meeting.unresolvedQuestions.length ? meeting.unresolvedQuestions.map((q) => `• ${q}`) : ['• Not Specified']),
    '',
    `IDENTIFIED PROJECT RISKS`,
    `------------------------`,
    ...(meeting.risks.length
      ? meeting.risks.map((r) => {
          const meta = [
            r.severity.toUpperCase(),
            r.source ? (r.source === 'explicit' ? 'EXPLICIT' : 'AI-INFERRED') : null,
            r.category ? r.category.replace(/_/g, ' ').toUpperCase() : null,
          ]
            .filter(Boolean)
            .join(' | ');
          const extra = [
            r.evidence ? `   Evidence: "${r.evidence}"` : null,
            r.recommendedAction ? `   Recommended Action: ${r.recommendedAction}` : null,
          ]
            .filter(Boolean)
            .join('\n');
          return `• [${meta}] ${r.description}${extra ? `\n${extra}` : ''}`;
        })
      : ['• Not Specified']),
    '',
    `SUGGESTED FOLLOW-UP ACTIONS`,
    `---------------------------`,
    ...(meeting.followUpActions.length ? meeting.followUpActions.map((f) => `• ${f}`) : ['• Not Specified']),
    '',
  ];

  triggerBlobDownload(
    `${safeSlug(meeting.title || 'meeting-analysis')}-analysis.txt`,
    lines.join('\n'),
    'text/plain;charset=utf-8;'
  );
}

export async function downloadMeetingAnalysisPdf(meeting: ExportableMeeting): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const renderSectionHeading = (label: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(label, margin, y);
    y += 16;
  };

  const renderBulletList = (items: string[]) => {
    const list = items.length ? items : ['Not Specified'];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    for (const item of list) {
      const wrapped = doc.splitTextToSize(`• ${item}`, maxWidth - 8);
      for (const line of wrapped) {
        ensureSpace(15);
        doc.text(line, margin + 6, y);
        y += 14;
      }
      y += 3;
    }
    y += 8;
  };

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('WORKPILOT AI  |  MEETING ANALYSIS', margin, 32);
  const titleLines = doc.splitTextToSize(meeting.title || 'Meeting Analysis', maxWidth);
  if (titleLines.length > 1) {
    doc.setFontSize(12.5);
    doc.text(titleLines.slice(0, 2), margin, 50);
  } else {
    doc.setFontSize(15);
    doc.text(titleLines[0] || 'Meeting Analysis', margin, 56);
  }

  y = 112;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Date: ${meeting.date || 'Not Specified'}   •   Department: ${meeting.department || 'Not Specified'}`,
    margin,
    y
  );
  y += 16;
  const participantLine = doc.splitTextToSize(
    `Participants: ${meeting.participants.length ? meeting.participants.join(', ') : 'Not Specified'}`,
    maxWidth
  );
  for (const line of participantLine) {
    ensureSpace(14);
    doc.text(line, margin, y);
    y += 14;
  }
  y += 12;

  if (meeting.intelligenceScore) {
    const s = meeting.intelligenceScore;
    renderSectionHeading(`Meeting Intelligence Score: ${s.total}/100 (AI-estimated)`);
    renderBulletList([
      `Clarity of objectives: ${s.clarityOfObjectives.score}/20 — ${s.clarityOfObjectives.explanation}`,
      `Clear decisions: ${s.clearDecisions.score}/20 — ${s.clearDecisions.explanation}`,
      `Assigned responsibilities: ${s.assignedResponsibilities.score}/20 — ${s.assignedResponsibilities.explanation}`,
      `Defined deadlines: ${s.definedDeadlines.score}/20 — ${s.definedDeadlines.explanation}`,
      `Resolution of discussion points: ${s.resolutionOfPoints.score}/20 — ${s.resolutionOfPoints.explanation}`,
      ...s.improvementSuggestions.map((imp) => `Improvement: ${imp}`),
    ]);
  }

  renderSectionHeading('Executive Summary');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  for (const line of doc.splitTextToSize(meeting.summary || 'Not Specified', maxWidth)) {
    ensureSpace(16);
    doc.text(line, margin, y);
    y += 15;
  }
  y += 12;

  renderSectionHeading('Discussion Topics');
  renderBulletList(meeting.topics);

  renderSectionHeading('Key Decisions');
  renderBulletList(meeting.decisions);

  renderSectionHeading('Action Items');
  renderBulletList(
    meeting.actionItems.map(
      (a) =>
        `[${a.approved ? 'Approved' : 'Excluded'}] ${a.title} — Owner: ${
          a.owner || 'Not Specified'
        } | Deadline: ${a.deadline || 'Not Specified'} | Priority: ${priorityDisplayLabel(a.priority)}${
          a.priorityReason ? ` (${a.priorityReason})` : ''
        }`
    )
  );

  renderSectionHeading('Unresolved Questions');
  renderBulletList(meeting.unresolvedQuestions);

  renderSectionHeading('Identified Project Risks');
  renderBulletList(
    meeting.risks.map((r) => {
      const meta = [
        r.severity.toUpperCase(),
        r.source === 'explicit' ? 'Explicit' : r.source === 'inferred' ? 'AI-inferred' : null,
        r.category ? r.category.replace(/_/g, ' ') : null,
      ]
        .filter(Boolean)
        .join(' | ');
      return `[${meta}] ${r.description}${r.evidence ? ` | Evidence: "${r.evidence}"` : ''}${
        r.recommendedAction ? ` | Action: ${r.recommendedAction}` : ''
      }`;
    })
  );

  renderSectionHeading('Suggested Follow-Up Actions');
  renderBulletList(meeting.followUpActions);

  doc.save(`${safeSlug(meeting.title || 'meeting-analysis')}-analysis.pdf`);
}
