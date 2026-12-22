import type {
  ActionItemDraft,
  AssistantCitation,
  EmailTone,
  MeetingIntelligenceScore,
  MeetingRecord,
  MeetingRisk,
  ReportMetricsSnapshot,
  ReportRecord,
  ReportType,
  TaskPriority,
  UserProfile,
  WorkspaceData,
} from '../types/workpilot';

export const DEMO_USER: UserProfile = {
  id: 'demo_recruiter_account',
  email: 'alex.mercer@northstar-demo.example',
  name: 'Alex Mercer',
  role: 'VP of Operations (Demo)',
  emailVerified: true,
  createdAt: '2026-11-18T09:00:00.000Z',
};

export interface DemoTranscriptPreset {
  id: string;
  title: string;
  date: string;
  department: string;
  transcript: string;
}

export const DEMO_SAMPLE_TRANSCRIPTS: DemoTranscriptPreset[] = [
  {
    id: 'preset_q1_vendor',
    title: 'Enterprise Vendor Consolidation & SLA Review',
    date: '2026-12-15',
    department: 'Operations',
    transcript: `Alex Mercer (VP Ops): Thanks everyone for joining. Today we need to finalize our Q1 cloud observability vendor consolidation and agree on SLA penalties before legal signs on Friday.
Priya Nair (Engineering Director): We evaluated Datapulse and MetricFlow. MetricFlow handles our 40TB daily log volume at 28% lower cost, and their SOC2 Type II report is already verified.
Marcus Chen (Procurement): Legal flagged Section 8.2 in MetricFlow's MSA. Right now uptime SLA is 99.9%, but we want 99.95% with automatic 15% service credits if latency breaches 500ms for more than 10 minutes.
Alex Mercer: Agreed. Let's make that our decision: we are selecting MetricFlow, contingent on amending Section 8.2 to 99.95% SLA.
Elena Rostova (Finance Lead): I need the final amortized three-year pricing schedule by December 19 so I can lock Q1 budget allocations.
Priya Nair: I will coordinate the sandbox migration checklist with DevOps by December 22. Also, risk-wise, we still have an open question on whether legacy cold-storage archives can be queried directly or need a one-time S3 export.
Marcus Chen: I will send the redlined MSA back to MetricFlow legal by December 17.
Alex Mercer: Great. Let's keep monitoring the archive query question before sign-off.`,
  },
  {
    id: 'preset_customer_onboarding',
    title: 'Enterprise Onboarding Automation Sync',
    date: '2026-12-15',
    department: 'Customer Success',
    transcript: `Jordan Lee (Customer Success): Our enterprise onboarding cycle currently takes 19 days from contract signature to first active workspace. We want to bring that under 10 days in January.
Sonia Patel (Solutions Architect): The biggest bottleneck is manual SSO configuration and CSV data validation. If we ship the self-serve SAML wizard before January 5, CS won't need engineering escalation for 80% of accounts.
Jordan Lee: Let's approve moving the SAML wizard to top priority for Sprint 14.
Devon Brooks (Product Manager): I'll update the onboarding playbook and record walkthrough templates by December 21.
Sonia Patel: One risk is that customers with legacy Okta tenants sometimes have custom attribute mappings that fail auto-validation. Who owns tier-2 escalation during the holiday week? That's still unresolved.
Jordan Lee: Good callout. I'll confirm the holiday on-call rotation with Support Ops by December 18.`,
  },
];

export interface PredefinedDemoAnalysis {
  suggestedTitle: string;
  summary: string;
  participants: string[];
  topics: string[];
  decisions: string[];
  actionItems: ActionItemDraft[];
  unresolvedQuestions: string[];
  risks: MeetingRisk[];
  followUpActions: string[];
  intelligenceScore: MeetingIntelligenceScore;
}

export const DEMO_PREDEFINED_ANALYSES: Record<string, PredefinedDemoAnalysis> = {
  preset_q1_vendor: {
    suggestedTitle: 'Enterprise Vendor Consolidation & SLA Review',
    summary: [
      'Overview:\nOperations, Engineering, Procurement, and Finance leadership convened to finalize Q1 cloud observability vendor consolidation and align on contractual SLA terms prior to Friday legal execution.',
      'Key Discussion Highlights:\nEngineering evaluated Datapulse against MetricFlow at 40TB daily log volume, confirming MetricFlow delivers 28% lower cost with verified SOC2 Type II compliance. Procurement flagged Section 8.2 of MetricFlow\'s MSA to strengthen uptime guarantees from 99.9% to 99.95% with automatic 15% service credits when latency exceeds 500ms for over 10 minutes. Finance requested a finalized three-year amortized pricing schedule to lock Q1 budgets.',
      'Outcomes & Next Steps:\nThe team selected MetricFlow contingent on the Section 8.2 SLA amendment. Marcus Chen will send redlines to MetricFlow legal by December 17, Elena Rostova expects final pricing by December 19, and Priya Nair will coordinate the DevOps sandbox migration checklist by December 22 while verifying whether cold-storage archives can be queried directly or require a one-time S3 export.',
    ].join('\n\n'),
    participants: ['Alex Mercer', 'Priya Nair', 'Marcus Chen', 'Elena Rostova'],
    topics: [
      'Q1 cloud observability vendor evaluation (Datapulse vs. MetricFlow)',
      'MSA Section 8.2 uptime SLA and 15% service credit terms',
      'Three-year amortized pricing schedule for Q1 budget lock',
      'DevOps sandbox migration readiness and cold-storage archive compatibility',
    ],
    decisions: [
      'Select MetricFlow as the Q1 cloud observability vendor, contingent on amending MSA Section 8.2 to a 99.95% uptime SLA with automatic 15% service credits for latency breaches exceeding 500ms for over 10 minutes.',
    ],
    actionItems: [
      {
        id: 'demo_vendor_ai_1',
        title: 'Send redlined MSA (Section 8.2 SLA amendment) back to MetricFlow legal',
        owner: 'Marcus Chen',
        deadline: 'December 17',
        priority: 'urgent',
        priorityReason: 'Earliest hard legal deadline and direct blocker for Friday vendor sign-off.',
        approved: true,
      },
      {
        id: 'demo_vendor_ai_2',
        title: 'Deliver final amortized three-year pricing schedule for Q1 budget lock',
        owner: 'Elena Rostova',
        deadline: 'December 19',
        priority: 'high',
        priorityReason: 'Required to lock Q1 Finance budget allocation right after legal review.',
        approved: true,
      },
      {
        id: 'demo_vendor_ai_3',
        title: 'Coordinate MetricFlow sandbox migration checklist with DevOps',
        owner: 'Priya Nair',
        deadline: 'December 22',
        priority: 'medium',
        priorityReason: 'Follow-on engineering prep scheduled after legal and pricing milestones.',
        approved: true,
      },
    ],
    unresolvedQuestions: [
      'Can legacy cold-storage archives be queried directly in MetricFlow or do they require a one-time S3 export?',
    ],
    risks: [
      {
        description:
          'Legal sign-off on Friday depends on MetricFlow accepting the Section 8.2 99.95% SLA and service credit amendment.',
        severity: 'high',
        category: 'dependency_blocker',
        source: 'explicit',
        evidence: 'we are selecting MetricFlow, contingent on amending Section 8.2 to 99.95% SLA.',
        recommendedAction: 'Escalate Section 8.2 redlines to MetricFlow legal lead and prepare a fallback SLA clause before Friday.',
      },
      {
        description:
          'Legacy cold-storage archive query compatibility is unconfirmed and may require a one-time S3 export prior to cutover.',
        severity: 'medium',
        category: 'unresolved_decision',
        source: 'explicit',
        evidence: 'we still have an open question on whether legacy cold-storage archives can be queried directly or need a one-time S3 export.',
        recommendedAction: 'Run a technical verification query against a sample cold-storage bucket before signing.',
      },
      {
        description:
          'Tight turnaround between December 17 redline delivery and Friday legal execution leaves minimal negotiation buffer.',
        severity: 'medium',
        category: 'deadline_conflict',
        source: 'inferred',
        evidence: 'Legal signs on Friday; Marcus sends redlined MSA by December 17.',
        recommendedAction: 'Schedule a live legal redline call on December 18 to avoid email latency.',
      },
    ],
    followUpActions: [
      'Confirm legacy cold-storage archive query capability before Friday legal sign-off.',
      'Track MetricFlow legal response on Section 8.2 redlines ahead of December 19 budget lock.',
    ],
    intelligenceScore: {
      total: 89,
      clarityOfObjectives: { score: 19, maxScore: 20, explanation: 'Opening statement clearly defined Q1 vendor consolidation and SLA agreement goals.' },
      clearDecisions: { score: 18, maxScore: 20, explanation: 'Final vendor choice (MetricFlow) and SLA condition were explicitly agreed upon.' },
      assignedResponsibilities: { score: 19, maxScore: 20, explanation: 'Every extracted action item named a specific owner (Marcus, Elena, Priya).' },
      definedDeadlines: { score: 18, maxScore: 20, explanation: 'Explicit calendar dates were stated for all three action items.' },
      resolutionOfPoints: { score: 15, maxScore: 20, explanation: 'One technical question on legacy cold-storage archive queries remained open.' },
      improvementSuggestions: [
        'Assign a named owner and target date to resolve the cold-storage archive query question.',
        'Confirm a backup vendor timeline in case MetricFlow rejects the 99.95% SLA amendment.',
      ],
      isAiEstimate: true,
    },
  },
  preset_customer_onboarding: {
    suggestedTitle: 'Enterprise Onboarding Automation Sync',
    summary: [
      'Overview:\nCustomer Success, Solutions Architecture, and Product reviewed the current 19-day enterprise onboarding cycle and defined immediate product and enablement priorities to reach under 10 days in January.',
      'Key Discussion Highlights:\nManual SSO setup and CSV validation were identified as the primary bottlenecks slowing workspace activation. Shipping a self-serve SAML configuration wizard prior to January 5 is projected to eliminate engineering escalations across 80% of incoming enterprise accounts. Legacy Okta tenants with custom attribute mappings remain a potential auto-validation risk, and tier-2 escalation coverage during the holiday week requires confirmation.',
      'Outcomes & Next Steps:\nThe team approved reprioritizing the self-serve SAML wizard to the top of Sprint 14 ahead of January 5. Jordan Lee will confirm the holiday tier-2 on-call rotation with Support Ops by December 18, and Devon Brooks will update the enterprise onboarding playbook and walkthrough templates by December 21.',
    ].join('\n\n'),
    participants: ['Jordan Lee', 'Sonia Patel', 'Devon Brooks'],
    topics: [
      'Reducing enterprise onboarding cycle from 19 days to under 10 days',
      'Self-serve SAML SSO wizard prioritization for Sprint 14',
      'Onboarding playbook and walkthrough documentation',
      'Holiday week tier-2 escalation ownership',
    ],
    decisions: [
      'Move the self-serve SAML wizard to top priority for Sprint 14 (target delivery before January 5).',
    ],
    actionItems: [
      {
        id: 'demo_onboard_ai_1',
        title: 'Confirm holiday on-call rotation for tier-2 escalation with Support Ops',
        owner: 'Jordan Lee',
        deadline: 'December 18',
        priority: 'high',
        priorityReason: 'Nearest deadline needed to eliminate holiday support coverage gap.',
        approved: true,
      },
      {
        id: 'demo_onboard_ai_2',
        title: 'Update enterprise onboarding playbook and record walkthrough templates',
        owner: 'Devon Brooks',
        deadline: 'December 21',
        priority: 'medium',
        priorityReason: 'Enablement deliverable supporting the January 5 launch.',
        approved: true,
      },
      {
        id: 'demo_onboard_ai_3',
        title: 'Ship self-serve SAML wizard for Sprint 14 to unblock SSO configuration',
        owner: 'Not Specified',
        deadline: 'January 5',
        priority: 'urgent',
        priorityReason: 'Critical Sprint 14 dependency impacting 80% of enterprise onboardings with no named engineering owner.',
        approved: true,
      },
    ],
    unresolvedQuestions: [
      'Who owns tier-2 escalation during the holiday week?',
    ],
    risks: [
      {
        description:
          'Customers with legacy Okta tenants may have custom attribute mappings that fail auto-validation.',
        severity: 'medium',
        category: 'dependency_blocker',
        source: 'explicit',
        evidence: 'customers with legacy Okta tenants sometimes have custom attribute mappings that fail auto-validation.',
        recommendedAction: 'Add custom mapping fallback documentation and automated validation warnings to the SAML wizard.',
      },
      {
        description:
          'No explicit engineering owner was assigned to deliver the critical Sprint 14 self-serve SAML wizard.',
        severity: 'high',
        category: 'missing_responsibility',
        source: 'inferred',
        evidence: 'Approved moving the SAML wizard to top priority for Sprint 14 without naming an engineering lead.',
        recommendedAction: 'Confirm an engineering DRI and Sprint 14 capacity immediately after the meeting.',
      },
    ],
    followUpActions: [
      'Document legacy Okta custom attribute fallback steps in the updated onboarding playbook.',
      'Publish confirmed Support Ops holiday escalation roster once finalized on December 18.',
    ],
    intelligenceScore: {
      total: 79,
      clarityOfObjectives: { score: 18, maxScore: 20, explanation: 'Target metric (19 days to under 10 days in January) was clearly defined.' },
      clearDecisions: { score: 17, maxScore: 20, explanation: 'Sprint 14 priority decision for SAML wizard was clear and decisive.' },
      assignedResponsibilities: { score: 13, maxScore: 20, explanation: 'Enablement and support follow-ups have owners, but the SAML wizard lacks a named owner.' },
      definedDeadlines: { score: 17, maxScore: 20, explanation: 'Explicit target dates (Dec 18, Dec 21, Jan 5) were stated.' },
      resolutionOfPoints: { score: 14, maxScore: 20, explanation: 'Holiday week tier-2 escalation ownership remained unresolved.' },
      improvementSuggestions: [
        'Name an engineering lead responsible for delivering the SAML wizard by January 5.',
        'Include Support Ops directly in onboarding risk planning to close holiday escalation gaps in real time.',
      ],
      isAiEstimate: true,
    },
  },
};

export function createInitialDemoWorkspace(): WorkspaceData {
  return {
    meetings: [
      {
        id: 'demo_mtg_1',
        title: 'Q4 Logistics Automation & Carrier API Rollout',
        date: '2026-12-12',
        department: 'Operations',
        rawTranscript:
          'Alex Mercer: Let us review the carrier API rollout readiness for January.\nPriya Nair: Rate-shopping API integration passed staging load tests at 1,200 req/sec.\nMarcus Chen: We decided to switch regional freight routing to the automated webhook pipeline starting Jan 4.\nElena Rostova: Finance needs unit-cost variance tracking enabled before cutover.',
        summary: [
          'Overview:\nOperations, Engineering, Procurement, and Finance reviewed production readiness for the Q4 carrier API rollout ahead of the January freight automation milestone.',
          'Key Discussion Highlights:\nStaging load tests for the rate-shopping API passed at 1,200 requests per second. Finance emphasized enabling unit-cost variance telemetry in the webhook payload prior to production cutover, while sandbox rate limits were flagged as a potential month-end batch reconciliation risk.',
          'Outcomes & Next Steps:\nLeadership approved transitioning regional freight routing to the automated webhook pipeline on January 4 while keeping legacy EDI fallback active in read-only shadow mode for 14 days. Priya Nair will add variance telemetry by December 18, Marcus Chen will finalize the carrier SLA addendum by December 20, and Alex Mercer will publish the dispatch runbook by December 23.',
        ].join('\n\n'),
        participants: ['Alex Mercer', 'Priya Nair', 'Marcus Chen', 'Elena Rostova'],
        topics: [
          'Carrier rate-shopping API staging performance',
          'January 4 webhook pipeline cutover timeline',
          'Finance unit-cost variance telemetry requirements',
        ],
        decisions: [
          'Cut over regional freight routing to the automated webhook pipeline on January 4.',
          'Maintain legacy EDI fallback in read-only shadow mode for 14 days post-cutover.',
        ],
        actionItems: [
          {
            id: 'demo_ai_1',
            title: 'Enable unit-cost variance telemetry in carrier webhook payload',
            owner: 'Priya Nair',
            deadline: '2026-12-18',
            priority: 'high',
            approved: true,
            convertedTaskId: 'demo_tsk_1',
          },
          {
            id: 'demo_ai_2',
            title: 'Finalize carrier SLA addendum with legal counsel',
            owner: 'Marcus Chen',
            deadline: '2026-12-20',
            priority: 'urgent',
            approved: true,
            convertedTaskId: 'demo_tsk_2',
          },
          {
            id: 'demo_ai_3',
            title: 'Publish January cutover runbook for regional dispatch leads',
            owner: 'Alex Mercer',
            deadline: '2026-12-23',
            priority: 'medium',
            approved: true,
          },
        ],
        unresolvedQuestions: [
          'Which regional hub will run the 48-hour canary test before full rollout?',
        ],
        risks: [
          {
            description: 'Carrier sandbox rate limits could throttle end-of-month batch reconciliation.',
            severity: 'medium',
            category: 'resource_limitation',
            source: 'explicit',
            evidence: 'Sandbox rate limits were flagged as a potential month-end batch reconciliation risk.',
            recommendedAction: 'Request elevated batch quota from the carrier before the January 4 webhook cutover.',
          },
          {
            description: 'Regional canary hub owner is not yet assigned ahead of production rollout.',
            severity: 'medium',
            category: 'missing_responsibility',
            source: 'inferred',
            evidence: 'Which regional hub will run the 48-hour canary test before full rollout?',
            recommendedAction: 'Designate one regional hub lead before publishing the December 23 runbook.',
          },
        ],
        followUpActions: [
          'Confirm regional canary hub owner prior to December 23 runbook publication.',
          'Schedule finance verification sign-off after staging telemetry update.',
        ],
        intelligenceScore: {
          total: 86,
          clarityOfObjectives: { score: 18, maxScore: 20, explanation: 'Cutover milestone and readiness checks were clearly framed.' },
          clearDecisions: { score: 18, maxScore: 20, explanation: 'Two concrete rollout decisions were formally confirmed.' },
          assignedResponsibilities: { score: 18, maxScore: 20, explanation: 'All three primary action items have named owners.' },
          definedDeadlines: { score: 17, maxScore: 20, explanation: 'Explicit ISO dates were attached to all action items.' },
          resolutionOfPoints: { score: 15, maxScore: 20, explanation: 'Canary hub selection remained open for follow-up.' },
          improvementSuggestions: [
            'Assign the regional canary hub owner before closing future readiness reviews.',
            'Document fallback triggers for month-end batch reconciliation throttling.',
          ],
          isAiEstimate: true,
        },
        createdAt: '2026-12-12T15:30:00.000Z',
        updatedAt: '2026-12-12T15:45:00.000Z',
      },
      {
        id: 'demo_mtg_2',
        title: 'SOC2 Type II Readiness & Access Governance Review',
        date: '2026-12-10',
        department: 'Security',
        rawTranscript:
          'Sonia Patel: Quarterly access reviews are 94% complete across production repositories.\nAlex Mercer: All contractor accounts without MFA must be suspended by December 17.\nDevon Brooks: Auditor evidence package export is scheduled for Monday.',
        summary: [
          'Overview:\nSecurity and Operations completed a pre-audit readiness checkpoint covering SOC2 Type II repository access reviews, contractor authentication compliance, and external evidence delivery.',
          'Key Discussion Highlights:\nQuarterly access reviews reached 94% completion across production repositories, with two legacy warehouse service accounts still relying on static API keys. Auditor evidence package exports are scheduled for Monday, pending clarification on whether raw SIEM retention exports beyond 90 days are required.',
          'Outcomes & Next Steps:\nThe team mandated hardware or app MFA enforcement across all contractor accounts by December 17 and froze non-critical IAM policy edits during the December 21–28 audit snapshot window. Sonia Patel will revoke non-compliant tokens by December 17 and Devon Brooks will compile the Q4 change-management log bundle by December 19.',
        ].join('\n\n'),
        participants: ['Alex Mercer', 'Sonia Patel', 'Devon Brooks'],
        topics: [
          'Quarterly repository access review completion',
          'Contractor MFA enforcement deadline',
          'SOC2 external auditor evidence bundle',
        ],
        decisions: [
          'Enforce mandatory hardware or app MFA on all contractor accounts by December 17.',
          'Freeze non-critical IAM policy edits during the December 21–28 audit snapshot window.',
        ],
        actionItems: [
          {
            id: 'demo_ai_4',
            title: 'Revoke stale contractor tokens lacking MFA verification',
            owner: 'Sonia Patel',
            deadline: '2026-12-17',
            priority: 'urgent',
            approved: true,
            convertedTaskId: 'demo_tsk_3',
          },
          {
            id: 'demo_ai_5',
            title: 'Compile Q4 production change-management audit log bundle',
            owner: 'Devon Brooks',
            deadline: '2026-12-19',
            priority: 'high',
            approved: true,
            convertedTaskId: 'demo_tsk_4',
          },
        ],
        unresolvedQuestions: [
          'Does the external auditor require raw SIEM retention exports beyond 90 days?',
        ],
        risks: [
          {
            description: 'Two legacy warehouse service accounts still rely on static API keys.',
            severity: 'high',
            category: 'dependency_blocker',
            source: 'explicit',
            evidence: 'Two legacy warehouse service accounts still rely on static API keys.',
            recommendedAction: 'Migrate both warehouse service accounts to OIDC tokens ahead of the audit snapshot freeze.',
          },
        ],
        followUpActions: [
          'Confirm SIEM retention requirement with external auditor.',
          'Migrate legacy warehouse service accounts from static keys to OIDC.',
        ],
        intelligenceScore: {
          total: 84,
          clarityOfObjectives: { score: 18, maxScore: 20, explanation: 'SOC2 pre-audit governance goals were well scoped.' },
          clearDecisions: { score: 18, maxScore: 20, explanation: 'Clear MFA enforcement and IAM freeze decisions recorded.' },
          assignedResponsibilities: { score: 17, maxScore: 20, explanation: 'Both primary compliance tasks have named owners.' },
          definedDeadlines: { score: 17, maxScore: 20, explanation: 'Specific compliance cutoff dates (Dec 17, Dec 19) were defined.' },
          resolutionOfPoints: { score: 14, maxScore: 20, explanation: 'Auditor SIEM retention scope remained open.' },
          improvementSuggestions: [
            'Schedule a brief auditor confirmation check on raw SIEM retention beyond 90 days.',
          ],
          isAiEstimate: true,
        },
        createdAt: '2026-12-10T17:00:00.000Z',
        updatedAt: '2026-12-10T17:20:00.000Z',
      },
      {
        id: 'demo_mtg_3',
        title: 'Annual Operating Plan & Headcount Allocation',
        date: '2026-12-08',
        department: 'Finance',
        rawTranscript:
          'Elena Rostova: Q1 hiring budget supports 4 senior engineers and 2 solutions architects.\nAlex Mercer: Let us prioritize data platform reliability roles first.',
        summary: [
          'Overview:\nExecutive Finance and Operations leadership met to finalize Q1 engineering and solutions architecture headcount allocations under the Annual Operating Plan.',
          'Key Discussion Highlights:\nQ1 budget capacity supports six total technical hires, with immediate focus placed on data platform reliability ahead of enterprise scale targets and potential December recruiting timeline slowdowns.',
          'Outcomes & Next Steps:\nLeadership approved opening 4 senior platform engineering roles and 2 enterprise solutions architect requisitions. Jordan Lee will publish the approved requisitions in the ATS by December 16 and monitor pipeline velocity weekly.',
        ].join('\n\n'),
        participants: ['Alex Mercer', 'Elena Rostova', 'Jordan Lee'],
        topics: [
          'Q1 engineering and solutions architect headcount budget',
          'Data platform reliability hiring prioritization',
        ],
        decisions: [
          'Approve 6 Q1 roles: 4 senior platform engineers and 2 enterprise solutions architects.',
        ],
        actionItems: [
          {
            id: 'demo_ai_6',
            title: 'Publish approved Q1 engineering role requisitions in ATS',
            owner: 'Jordan Lee',
            deadline: '2026-12-16',
            priority: 'medium',
            approved: true,
            convertedTaskId: 'demo_tsk_5',
          },
        ],
        unresolvedQuestions: [],
        risks: [
          {
            description: 'Extended December recruiting timelines may push start dates into February.',
            severity: 'low',
            category: 'project_delay',
            source: 'inferred',
            evidence: 'Opening 6 Q1 technical roles in mid-December may encounter holiday hiring slowdowns.',
            recommendedAction: 'Monitor pipeline velocity weekly and prioritize senior platform engineering screens first.',
          },
        ],
        followUpActions: [
          'Review recruiting pipeline weekly to mitigate February start-date drift.',
        ],
        intelligenceScore: {
          total: 90,
          clarityOfObjectives: { score: 18, maxScore: 20, explanation: 'Q1 headcount budget target was stated concisely.' },
          clearDecisions: { score: 18, maxScore: 20, explanation: 'Exact count and role split (4 + 2) were approved.' },
          assignedResponsibilities: { score: 18, maxScore: 20, explanation: 'ATS requisition ownership clearly assigned to Jordan Lee.' },
          definedDeadlines: { score: 17, maxScore: 20, explanation: 'Target requisition launch date (Dec 16) was established.' },
          resolutionOfPoints: { score: 19, maxScore: 20, explanation: 'All agenda questions were resolved during the session.' },
          improvementSuggestions: [
            'Define interview panel owners to keep December turnaround tight.',
          ],
          isAiEstimate: true,
        },
        createdAt: '2026-12-08T14:00:00.000Z',
        updatedAt: '2026-12-08T14:25:00.000Z',
      },
      {
        id: 'demo_mtg_4',
        title: 'Cloud Cost Optimization & Database Scaling Sync',
        date: '2026-12-05',
        department: 'Engineering',
        rawTranscript:
          'Priya Nair: Monthly RDS read-replica spend grew 22% after November traffic growth.\nMarcus Chen: Moving archival analytics queries to a scheduled Parquet snapshot can cut spend by roughly $14,000 per month.\nDevon Brooks: Who is owning the staging connection-pool benchmark before we resize the primary cluster? Still TBD.',
        summary: [
          'Overview:\nEngineering, Procurement, and Product reviewed rising cloud database costs following November traffic expansion and evaluated immediate scaling and cost-containment levers.',
          'Key Discussion Highlights:\nMonthly RDS read-replica expenditure increased 22% month-over-month. Offloading historical analytics queries to scheduled Parquet snapshots is projected to save ~$14,000 monthly, though staging connection-pool benchmarks before resizing the primary cluster still lack an assigned owner.',
          'Outcomes & Next Steps:\nThe team agreed to run a two-week archival query offload pilot in staging prior to committing to cluster downsizing. A named engineering owner is still required to lead the connection-pool benchmark, and Priya Nair will publish the replica rightsizing proposal by December 21.',
        ].join('\n\n'),
        participants: ['Priya Nair', 'Marcus Chen', 'Devon Brooks'],
        topics: [
          'RDS read-replica cost increase (+22% MoM)',
          'Scheduled Parquet snapshot offload (~$14k/mo savings)',
          'Primary cluster connection-pool benchmarking',
        ],
        decisions: [
          'Run a two-week staging pilot offloading archival analytics queries to Parquet snapshots before resizing production.',
        ],
        actionItems: [
          {
            id: 'demo_ai_7',
            title: 'Run staging connection-pool benchmark prior to primary cluster resize',
            owner: 'Not Specified',
            deadline: 'Not Specified',
            priority: 'high',
            priorityReason: 'Blocking safe cluster downsizing with no confirmed owner or target date.',
            approved: true,
            convertedTaskId: 'demo_tsk_8',
          },
          {
            id: 'demo_ai_8',
            title: 'Publish RDS read-replica rightsizing cost proposal',
            owner: 'Priya Nair',
            deadline: '2026-12-21',
            priority: 'medium',
            approved: true,
          },
        ],
        unresolvedQuestions: [
          'Who owns the staging connection-pool benchmark before resizing the primary database cluster?',
        ],
        risks: [
          {
            description: 'Staging connection-pool benchmark lacks an assigned owner, delaying safe database resizing.',
            severity: 'high',
            category: 'missing_responsibility',
            source: 'explicit',
            evidence: 'Who is owning the staging connection-pool benchmark before we resize the primary cluster? Still TBD.',
            recommendedAction: 'Assign a backend infrastructure engineer to complete the benchmark before December 22.',
          },
          {
            description: 'Unchecked read-replica growth could push Q1 infrastructure spend above budget forecast.',
            severity: 'medium',
            category: 'resource_limitation',
            source: 'inferred',
            evidence: 'Monthly RDS read-replica spend grew 22% after November traffic growth.',
            recommendedAction: 'Track replica query cost weekly until the Parquet offload pilot completes.',
          },
        ],
        followUpActions: [
          'Assign an owner and deadline for the staging connection-pool benchmark.',
          'Review Parquet pilot cost deltas at the next Engineering sync.',
        ],
        intelligenceScore: {
          total: 76,
          clarityOfObjectives: { score: 17, maxScore: 20, explanation: 'Cost growth problem (+22% MoM) and savings lever were clearly stated.' },
          clearDecisions: { score: 16, maxScore: 20, explanation: 'Two-week Parquet offload pilot was agreed upon.' },
          assignedResponsibilities: { score: 13, maxScore: 20, explanation: 'One high-priority benchmark item remained unassigned.' },
          definedDeadlines: { score: 14, maxScore: 20, explanation: 'Only one of two action items carried a target date.' },
          resolutionOfPoints: { score: 16, maxScore: 20, explanation: 'Benchmark ownership question stayed open.' },
          improvementSuggestions: [
            'Confirm an explicit backend owner and deadline whenever a performance benchmark gates resizing.',
            'Include Finance in future infrastructure scaling checkpoints.',
          ],
          isAiEstimate: true,
        },
        createdAt: '2026-12-05T16:00:00.000Z',
        updatedAt: '2026-12-05T16:30:00.000Z',
      },
    ],
    tasks: [
      {
        id: 'demo_tsk_1',
        title: 'Enable unit-cost variance telemetry in carrier webhook payload',
        description: 'Extracted from meeting "Q4 Logistics Automation & Carrier API Rollout" (2026-12-12)',
        owner: 'Priya Nair',
        deadline: '2026-12-18',
        priority: 'high',
        status: 'in_progress',
        goalLabel: 'Team Goal',
        tags: ['telemetry', 'webhook', 'ops'],
        subtasks: [
          { id: 'sub_1a', title: 'Add unit_cost_delta field to webhook schema', completed: true },
          { id: 'sub_1b', title: 'Validate finance variance calculation in staging', completed: true },
          { id: 'sub_1c', title: 'Configure alert rule for >4% freight delta', completed: false },
          { id: 'sub_1d', title: 'Verify dashboard sync with Elena Rostova', completed: false },
        ],
        sourceMeetingId: 'demo_mtg_1',
        sourceMeetingTitle: 'Q4 Logistics Automation & Carrier API Rollout',
        sourceActionItemId: 'demo_ai_1',
        createdAt: '2026-12-12T15:50:00.000Z',
        updatedAt: '2026-12-13T10:00:00.000Z',
      },
      {
        id: 'demo_tsk_2',
        title: 'Finalize carrier SLA addendum with legal counsel',
        description: 'Extracted from meeting "Q4 Logistics Automation & Carrier API Rollout" (2026-12-12)',
        owner: 'Marcus Chen',
        deadline: '2026-12-20',
        priority: 'urgent',
        status: 'todo',
        goalLabel: 'Project Goal',
        tags: ['legal', 'sla', 'vendor'],
        subtasks: [
          { id: 'sub_2a', title: 'Redline Section 8.2 uptime guarantee to 99.95%', completed: true },
          { id: 'sub_2b', title: 'Confirm automatic 15% service credit terms', completed: false },
          { id: 'sub_2c', title: 'Collect counter-signature from carrier legal', completed: false },
        ],
        sourceMeetingId: 'demo_mtg_1',
        sourceMeetingTitle: 'Q4 Logistics Automation & Carrier API Rollout',
        sourceActionItemId: 'demo_ai_2',
        createdAt: '2026-12-12T15:50:00.000Z',
        updatedAt: '2026-12-12T15:50:00.000Z',
      },
      {
        id: 'demo_tsk_3',
        title: 'Revoke stale contractor tokens lacking MFA verification',
        description: 'Extracted from meeting "SOC2 Type II Readiness & Access Governance Review" (2026-12-10)',
        owner: 'Sonia Patel',
        deadline: '2026-12-17',
        priority: 'urgent',
        status: 'in_progress',
        goalLabel: 'Team Goal',
        tags: ['security', 'soc2', 'iam'],
        subtasks: [
          { id: 'sub_3a', title: 'Export contractor IAM token inventory', completed: true },
          { id: 'sub_3b', title: 'Notify active vendors of Dec 17 cutoff', completed: true },
          { id: 'sub_3c', title: 'Suspend non-MFA credentials', completed: false },
        ],
        sourceMeetingId: 'demo_mtg_2',
        sourceMeetingTitle: 'SOC2 Type II Readiness & Access Governance Review',
        sourceActionItemId: 'demo_ai_4',
        createdAt: '2026-12-10T17:25:00.000Z',
        updatedAt: '2026-12-14T09:15:00.000Z',
      },
      {
        id: 'demo_tsk_4',
        title: 'Compile Q4 production change-management audit log bundle',
        description: 'Extracted from meeting "SOC2 Type II Readiness & Access Governance Review" (2026-12-10)',
        owner: 'Devon Brooks',
        deadline: '2026-12-19',
        priority: 'high',
        status: 'todo',
        goalLabel: 'Project Goal',
        tags: ['audit', 'compliance'],
        subtasks: [
          { id: 'sub_4a', title: 'Collect signed deployment approvals for Oct-Dec', completed: false },
          { id: 'sub_4b', title: 'Cross-check PR merge logs against ticket IDs', completed: false },
        ],
        sourceMeetingId: 'demo_mtg_2',
        sourceMeetingTitle: 'SOC2 Type II Readiness & Access Governance Review',
        sourceActionItemId: 'demo_ai_5',
        createdAt: '2026-12-10T17:25:00.000Z',
        updatedAt: '2026-12-10T17:25:00.000Z',
      },
      {
        id: 'demo_tsk_5',
        title: 'Publish approved Q1 engineering role requisitions in ATS',
        description: 'Extracted from meeting "Annual Operating Plan & Headcount Allocation" (2026-12-08)',
        owner: 'Jordan Lee',
        deadline: '2026-12-16',
        priority: 'medium',
        status: 'completed',
        goalLabel: 'Team Goal',
        tags: ['hiring', 'q1-plan'],
        subtasks: [
          { id: 'sub_5a', title: 'Finalize Senior Platform Engineer job spec', completed: true },
          { id: 'sub_5b', title: 'Open Solutions Architect requisitions', completed: true },
        ],
        sourceMeetingId: 'demo_mtg_3',
        sourceMeetingTitle: 'Annual Operating Plan & Headcount Allocation',
        sourceActionItemId: 'demo_ai_6',
        createdAt: '2026-12-08T14:30:00.000Z',
        updatedAt: '2026-12-11T16:10:00.000Z',
      },
      {
        id: 'demo_tsk_6',
        title: 'Rotate legacy warehouse service account keys to OIDC tokens',
        description: 'Remediate high-severity finding raised in SOC2 access governance review.',
        owner: 'Sonia Patel',
        deadline: '2026-12-14',
        priority: 'high',
        status: 'todo',
        goalLabel: 'Project Goal',
        tags: ['oidc', 'security'],
        subtasks: [
          { id: 'sub_6a', title: 'Provision workload identity pool', completed: true },
          { id: 'sub_6b', title: 'Migrate warehouse ETL job configs', completed: false },
          { id: 'sub_6c', title: 'Disable legacy static API keys', completed: false },
        ],
        createdAt: '2026-12-11T11:00:00.000Z',
        updatedAt: '2026-12-11T11:00:00.000Z',
      },
      {
        id: 'demo_tsk_7',
        title: 'Verify EDI fallback shadow-mode alerting thresholds',
        description: 'Confirm automated Slack/PagerDuty alert delivery on webhook parity drift.',
        owner: 'Priya Nair',
        deadline: '2026-12-14',
        priority: 'medium',
        status: 'completed',
        goalLabel: 'Team Goal',
        tags: ['monitoring', 'edi'],
        subtasks: [
          { id: 'sub_7a', title: 'Run synthetic parity drift test', completed: true },
          { id: 'sub_7b', title: 'Verify PagerDuty escalation routing', completed: true },
        ],
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-13T17:40:00.000Z',
      },
      {
        id: 'demo_tsk_8',
        title: 'Run staging connection-pool benchmark prior to primary cluster resize',
        description: 'Extracted from meeting "Cloud Cost Optimization & Database Scaling Sync" (2026-12-05). Owner not yet confirmed.',
        owner: 'Not Specified',
        deadline: 'Not Specified',
        priority: 'high',
        status: 'todo',
        goalLabel: 'Engineering Goal',
        tags: ['database', 'backend', 'cost'],
        subtasks: [
          { id: 'sub_8a', title: 'Mirror peak read/write query mix in staging', completed: false },
          { id: 'sub_8b', title: 'Document p95 latency at 1.5x current load', completed: false },
        ],
        sourceMeetingId: 'demo_mtg_4',
        sourceMeetingTitle: 'Cloud Cost Optimization & Database Scaling Sync',
        sourceActionItemId: 'demo_ai_7',
        createdAt: '2026-12-05T16:35:00.000Z',
        updatedAt: '2026-12-05T16:35:00.000Z',
      },
    ],
    emailDrafts: [
      {
        id: 'demo_eml_1',
        meetingId: 'demo_mtg_1',
        meetingTitle: 'Q4 Logistics Automation & Carrier API Rollout',
        subject: 'Follow-up & Action Plan: Q4 Logistics Automation Carrier API Rollout',
        recipients: 'Priya Nair, Marcus Chen, Elena Rostova',
        tone: 'executive',
        body: `Hi Team,

Thank you for aligning on the Carrier API rollout readiness during our December 12 review. Below is the confirmed decision summary and owner commitments ahead of the January 4 cutover:

Key Decisions Confirmed:
• Transition regional freight routing to the automated webhook pipeline on January 4.
• Retain the legacy EDI fallback in read-only shadow mode for 14 days post-cutover.

Action Items & Deadlines:
• Priya Nair — Enable unit-cost variance telemetry in carrier webhook payload (Due: 2026-12-18)
• Marcus Chen — Finalize carrier SLA addendum with legal counsel (Due: 2026-12-20)
• Alex Mercer — Publish January cutover runbook for regional dispatch leads (Due: 2026-12-23)

Open Item to Resolve:
• Confirm which regional hub will host the 48-hour canary test prior to full rollout.

Please reply directly if any timeline adjustments are required before Friday.

Best regards,
Alex Mercer`,
        createdAt: '2026-12-12T16:00:00.000Z',
        updatedAt: '2026-12-12T16:00:00.000Z',
      },
    ],
    reports: [
      {
        id: 'demo_rpt_1',
        type: 'weekly_summary',
        title: 'Weekly Executive Operations & Execution Summary (Sample)',
        executiveSummary:
          'Across 4 tracked sample meetings and 8 synthetic operational tasks, completion stands at 25% with 2 tasks actively in progress, 1 unassigned engineering task, and urgent compliance/legal milestones tracked ahead of cutover.',
        sections: [
          {
            heading: 'Decision & Meeting Momentum',
            bullets: [
              '4 synthetic reviews captured covering Operations, Security, Finance, and Engineering.',
              '6 confirmed operational decisions including January 4 webhook cutover, MFA enforcement, and Parquet offload pilot.',
            ],
          },
          {
            heading: 'Task Delivery & Urgent Priorities',
            bullets: [
              '2 tasks completed on schedule (Q1 role requisitions and EDI shadow-mode alerting).',
              '1 high-priority task still needs an assigned owner (staging connection-pool benchmark).',
            ],
          },
          {
            heading: 'Identified Risks Requiring Mitigation',
            bullets: [
              'High risk: Two legacy warehouse service accounts still rely on static API keys.',
              'High risk: Staging connection-pool benchmark lacks an assigned engineering owner.',
            ],
          },
        ],
        metricsSnapshot: {
          totalMeetings: 4,
          totalTasks: 8,
          todoTasks: 4,
          inProgressTasks: 2,
          completedTasks: 2,
          completionRate: 25,
          highPriorityOpen: 5,
          emailDraftsCount: 1,
        },
        createdAt: '2026-12-14T08:30:00.000Z',
      },
    ],
    activityLogs: [
      {
        id: 'demo_act_1',
        action: 'Report generated',
        category: 'report',
        detail: 'Generated "Weekly Executive Operations & Execution Summary (Sample)"',
        timestamp: '2026-12-14T08:30:00.000Z',
      },
      {
        id: 'demo_act_2',
        action: 'Task updated',
        category: 'task',
        detail: 'Moved "Verify EDI fallback shadow-mode alerting thresholds" to completed',
        timestamp: '2026-12-13T17:40:00.000Z',
      },
      {
        id: 'demo_act_3',
        action: 'Email draft saved',
        category: 'email',
        detail: 'Saved draft "Follow-up & Action Plan: Q4 Logistics Automation Carrier API Rollout"',
        timestamp: '2026-12-12T16:00:00.000Z',
      },
      {
        id: 'demo_act_4',
        action: 'Meeting saved',
        category: 'meeting',
        detail: 'Saved "Q4 Logistics Automation & Carrier API Rollout" (3 action items)',
        timestamp: '2026-12-12T15:45:00.000Z',
      },
    ],
    settings: {
      theme: 'dark',
      defaultEmailTone: 'executive',
      organizationName: 'Northstar Logistics (Demo Workspace)',
    },
  };
}

// Deterministic client-side Demo Mode generators (never calls live Gemini API)
export function demoAnalyzeTranscript(title: string, transcript: string, presetId?: string) {
  const matchedPreset =
    (presetId && DEMO_SAMPLE_TRANSCRIPTS.find((p) => p.id === presetId)) ||
    DEMO_SAMPLE_TRANSCRIPTS.find(
      (p) => p.transcript.trim() === transcript.trim()
    );

  if (matchedPreset && DEMO_PREDEFINED_ANALYSES[matchedPreset.id]) {
    const predefined = DEMO_PREDEFINED_ANALYSES[matchedPreset.id];
    const stamp = Date.now();
    return {
      ...predefined,
      actionItems: predefined.actionItems.map((item, idx) => ({
        ...item,
        id: `demo_gen_ai_${stamp}_${idx}`,
      })),
    };
  }

  const lines = transcript
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const speakers = Array.from(
    new Set(
      lines
        .map((l) => {
          const match = l.match(/^([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s*(?:\([^)]+\))?:/);
          return match ? match[1] : null;
        })
        .filter((s): s is string => Boolean(s))
    )
  );

  const decisions = lines
    .filter((l) => /decid|agree|approv|finaliz|select/i.test(l))
    .slice(0, 4)
    .map((l) => l.replace(/^[^:]+:\s*/, ''));

  const actionLines = lines.filter((l) =>
    /will|need|by\s+(?:dec|jan|fri|mon|202\d)|send|update|confirm|coordinate/i.test(l)
  );
  const actionItems: ActionItemDraft[] = (actionLines.length ? actionLines : lines.slice(0, 2))
    .slice(0, 5)
    .map((l, idx) => {
      const speakerMatch = l.match(/^([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s*(?:\([^)]+\))?:/);
      const owner = speakerMatch ? speakerMatch[1] : 'Not Specified';
      const dateMatch = l.match(/(December\s+\d+|January\s+\d+|\d{4}-\d{2}-\d{2}|Friday|Monday)/i);
      const priority: TaskPriority = /urgent|sla|legal|mfa|security|top priority/i.test(l)
        ? 'high'
        : 'medium';
      return {
        id: `demo_gen_ai_${Date.now()}_${idx}`,
        title: l.replace(/^[^:]+:\s*/, '').slice(0, 120),
        owner,
        deadline: dateMatch ? dateMatch[1] : 'Not Specified',
        priority,
        approved: true,
      };
    });

  const unresolvedQuestions = lines
    .filter((l) => /\?|unresolved|open question/i.test(l))
    .slice(0, 3)
    .map((l) => l.replace(/^[^:]+:\s*/, ''));

  const risks: MeetingRisk[] = lines
    .filter((l) => /risk|fail|limit|bottleneck|throttle|legacy/i.test(l))
    .slice(0, 3)
    .map((l) => ({
      description: l.replace(/^[^:]+:\s*/, ''),
      severity: (/high|critical|fail/i.test(l) ? 'high' : 'medium') as 'low' | 'medium' | 'high',
      category: /delay|push|late/i.test(l)
        ? 'project_delay'
        : /limit|resource|capacity/i.test(l)
        ? 'resource_limitation'
        : 'dependency_blocker',
      source: 'explicit' as const,
      evidence: l.replace(/^[^:]+:\s*/, '').slice(0, 220),
      recommendedAction: 'Confirm owner mitigation plan prior to next milestone check-in.',
    }));

  const topics = lines
    .slice(0, 3)
    .map((l) => l.replace(/^[^:]+:\s*/, '').split(/[.!?]/)[0]?.trim() || '')
    .filter(Boolean);

  const followUpActions = [
    ...(unresolvedQuestions.length
      ? [`Resolve open question: ${unresolvedQuestions[0]}`]
      : []),
    ...(actionItems.length
      ? [`Confirm owner deadlines for ${actionItems.length} action item(s) with stakeholders.`]
      : []),
  ];

  const effectiveTitle = title.trim() || 'Demo Meeting Sample';
  const cleanedLines = lines
    .map((l) => l.replace(/^[^:]+:\s*/, '').trim())
    .filter(Boolean);

  const overviewText =
    `Reviewed "${effectiveTitle}" with ${speakers.length ? `${speakers.length} identified participant(s) (${speakers.join(', ')})` : 'participants not explicitly named in the transcript'}.` +
    (cleanedLines.length > 0 ? ` Primary discussion opened with: ${cleanedLines[0]}` : '');

  const highlightsText =
    topics.length > 0
      ? `Core discussion centered on ${topics.join('; ')}.${risks.length > 0 ? ` Highlighted risk: ${risks[0].description}` : ''}`
      : cleanedLines.slice(0, 2).join(' ') || 'No distinct discussion highlights were extracted.';

  const outcomesText =
    (decisions.length > 0
      ? `Confirmed ${decisions.length} decision(s), including: ${decisions[0]}`
      : 'No formal decisions were explicitly stated in the transcript.') +
    ` Captured ${actionItems.length} action item(s) and ${unresolvedQuestions.length} unresolved question(s) for stakeholder follow-up.`;

  const structuredSummary = [
    `Overview:\n${overviewText}`,
    `Key Discussion Highlights:\n${highlightsText}`,
    `Outcomes & Next Steps:\n${outcomesText}`,
  ].join('\n\n');

  const assignedCount = actionItems.filter((a) => a.owner !== 'Not Specified').length;
  const deadlineCount = actionItems.filter((a) => a.deadline !== 'Not Specified').length;
  const scoreObj = {
    clarityOfObjectives: { score: topics.length > 0 ? 15 : 9, maxScore: 20 as const, explanation: 'Demo heuristic based on detected discussion topics.' },
    clearDecisions: { score: decisions.length > 0 ? 16 : 8, maxScore: 20 as const, explanation: `${decisions.length} decision(s) detected in transcript.` },
    assignedResponsibilities: {
      score: actionItems.length > 0 ? Math.round((assignedCount / actionItems.length) * 18) : 6,
      maxScore: 20 as const,
      explanation: `${assignedCount} of ${actionItems.length} action item(s) named an explicit owner.`,
    },
    definedDeadlines: {
      score: actionItems.length > 0 ? Math.round((deadlineCount / actionItems.length) * 18) : 6,
      maxScore: 20 as const,
      explanation: `${deadlineCount} of ${actionItems.length} action item(s) stated a deadline.`,
    },
    resolutionOfPoints: {
      score: unresolvedQuestions.length === 0 ? 17 : Math.max(8, 17 - unresolvedQuestions.length * 3),
      maxScore: 20 as const,
      explanation: `${unresolvedQuestions.length} unresolved question(s) remained open.`,
    },
  };
  const totalScore =
    scoreObj.clarityOfObjectives.score +
    scoreObj.clearDecisions.score +
    scoreObj.assignedResponsibilities.score +
    scoreObj.definedDeadlines.score +
    scoreObj.resolutionOfPoints.score;

  return {
    suggestedTitle: effectiveTitle,
    summary: structuredSummary,
    participants: speakers.length ? speakers : ['Not Specified'],
    topics,
    decisions,
    actionItems: actionItems.map((a) => ({
      ...a,
      priorityReason:
        a.priority === 'high'
          ? 'Demo keyword heuristic flagged urgent/security/priority language.'
          : 'Standard priority assigned in Demo Mode heuristic.',
    })),
    unresolvedQuestions,
    risks,
    followUpActions,
    intelligenceScore: {
      total: totalScore,
      ...scoreObj,
      improvementSuggestions: [
        'Sign in with a verified account to run full Gemini AI rubric evaluation.',
        ...(assignedCount < actionItems.length ? ['Assign explicit owners to every open action item.'] : []),
        ...(deadlineCount < actionItems.length ? ['Attach clear target dates to deliverables.'] : []),
      ],
      isAiEstimate: true as const,
    },
  };
}

export function demoDraftEmail(meeting: MeetingRecord, tone: EmailTone, recipients: string) {
  const toneIntro =
    tone === 'executive'
      ? `Here is the executive summary and confirmed execution plan from "${meeting.title}" (${meeting.date}).`
      : tone === 'collaborative'
      ? `Thanks everyone for a productive session on "${meeting.title}" (${meeting.date}). Here is a recap of what we aligned on together.`
      : `Action summary and owner deadlines from "${meeting.title}" (${meeting.date}):`;

  const decisionsBlock = meeting.decisions.length
    ? `\nKey Decisions:\n${meeting.decisions.map((d) => `• ${d}`).join('\n')}\n`
    : '';

  const actionsBlock = meeting.actionItems.length
    ? `\nAction Items:\n${meeting.actionItems
        .map((a) => `• ${a.owner} — ${a.title} (Target: ${a.deadline}, Priority: ${a.priority})`)
        .join('\n')}\n`
    : '';

  return {
    subject: `[Demo Draft] Follow-up: ${meeting.title}`,
    recipients: recipients || meeting.participants.join(', ') || 'Team Leads',
    body: `Hi Team,\n\n${toneIntro}\n\nSummary:\n${meeting.summary}\n${decisionsBlock}${actionsBlock}\nNote: This draft was prepared in Demo Mode for review and export only.\n\nBest regards,\nAlex Mercer`,
  };
}

export function demoGenerateReport(
  type: ReportType,
  ws: WorkspaceData,
  metrics: ReportMetricsSnapshot,
  meeting?: MeetingRecord
): ReportRecord {
  const labelMap: Record<ReportType, string> = {
    meeting: meeting ? `Meeting Report: ${meeting.title} (Demo)` : 'Meeting Report (Demo)',
    task_progress: 'Task Progress & Delivery Report (Demo)',
    weekly_summary: 'Weekly Productivity Summary (Demo)',
  };

  return {
    id: `demo_rpt_${Date.now()}`,
    type,
    title: labelMap[type],
    executiveSummary: `[Demo Mode Report] Generated from ${metrics.totalMeetings} demo meeting(s) and ${metrics.totalTasks} demo task(s). Current completion rate is ${metrics.completionRate}% with ${metrics.highPriorityOpen} high/urgent items open.`,
    sections: [
      {
        heading: 'Workspace Execution Snapshot',
        bullets: [
          `Total Meetings Analyzed: ${metrics.totalMeetings}`,
          `Tasks Status: ${metrics.todoTasks} To Do, ${metrics.inProgressTasks} In Progress, ${metrics.completedTasks} Completed`,
          `Open High/Urgent Priority Tasks: ${metrics.highPriorityOpen}`,
        ],
      },
      {
        heading: type === 'meeting' && meeting ? 'Meeting Highlights & Decisions' : 'Recent Operational Highlights',
        bullets:
          type === 'meeting' && meeting
            ? meeting.decisions.length
              ? meeting.decisions
              : [meeting.summary]
            : ws.tasks.slice(0, 4).map((t) => `${t.title} — ${t.owner} (${t.status.replace('_', ' ')}, due ${t.deadline})`),
      },
    ],
    metricsSnapshot: metrics,
    meetingId: meeting?.id,
    createdAt: new Date().toISOString(),
  };
}

export function demoAnswerAssistant(question: string, ws: WorkspaceData): {
  answer: string;
  citations: AssistantCitation[];
  missingInfo: string[];
} {
  const q = question.toLowerCase();
  const todayIso = new Date().toISOString().slice(0, 10);

  // 1. Overdue tasks starter question
  if (q.includes('overdue') || q.includes('past due') || q.includes('late')) {
    const overdue = ws.tasks.filter(
      (t) =>
        t.status !== 'completed' &&
        /^\d{4}-\d{2}-\d{2}$/.test(t.deadline) &&
        t.deadline < todayIso
    );
    if (overdue.length === 0) {
      return {
        answer:
          '[Precomputed Demo Response] None of the open sample tasks currently have a deadline earlier than today.',
        citations: [],
        missingInfo: [],
      };
    }
    return {
      answer:
        `[Precomputed Demo Response] Found ${overdue.length} overdue open task(s) in the synthetic sample workspace:\n\n` +
        overdue
          .map(
            (t) =>
              `• ${t.title} — Owner: ${t.owner}, Due: ${t.deadline}, Priority: ${t.priority}, Status: ${t.status.replace('_', ' ')}`
          )
          .join('\n'),
      citations: overdue.slice(0, 5).map((t) => ({
        type: 'task' as const,
        id: t.id,
        title: t.title,
        evidence: `Owner: ${t.owner} • Due: ${t.deadline} • Status: ${t.status.replace('_', ' ')}`,
      })),
      missingInfo: [],
    };
  }

  // 2. Unassigned tasks starter question
  if (q.includes('no assigned') || q.includes('unassigned') || q.includes('no owner') || q.includes('without owner')) {
    const unassigned = ws.tasks.filter(
      (t) => !t.owner.trim() || t.owner.trim().toLowerCase() === 'not specified'
    );
    if (unassigned.length === 0) {
      return {
        answer: '[Precomputed Demo Response] Every task in the current demo workspace has an assigned owner.',
        citations: [],
        missingInfo: [],
      };
    }
    return {
      answer:
        `[Precomputed Demo Response] Found ${unassigned.length} task(s) without an assigned owner in the sample workspace:\n\n` +
        unassigned
          .map(
            (t) =>
              `• ${t.title} — Priority: ${t.priority}, Deadline: ${t.deadline}, Source: ${t.sourceMeetingTitle || 'Manual task'}`
          )
          .join('\n'),
      citations: unassigned.map((t) => ({
        type: 'task' as const,
        id: t.id,
        title: t.title,
        evidence: `Owner: Not Specified • Deadline: ${t.deadline} • Priority: ${t.priority}`,
      })),
      missingInfo: unassigned.map((t) => `Owner confirmation required for "${t.title}".`),
    };
  }

  // 3. Major risks starter question
  if (q.includes('risk') || q.includes('blocker') || q.includes('delay')) {
    const allRisks = ws.meetings.flatMap((m) =>
      (m.risks ?? []).map((r) => ({ meeting: m, risk: r }))
    );
    const prioritized = [...allRisks].sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 };
      return rank[a.risk.severity] - rank[b.risk.severity];
    });
    if (prioritized.length === 0) {
      return {
        answer: '[Precomputed Demo Response] No risks are recorded in the current demo meetings.',
        citations: [],
        missingInfo: [],
      };
    }
    return {
      answer:
        `[Precomputed Demo Response] Identified ${prioritized.length} risks across ${ws.meetings.length} sample meetings:\n\n` +
        prioritized
          .slice(0, 5)
          .map(
            ({ meeting, risk }) =>
              `• [${risk.severity.toUpperCase()} · ${risk.source === 'inferred' ? 'AI-inferred' : 'Explicit'}] ${risk.description} (${meeting.title})`
          )
          .join('\n'),
      citations: prioritized.slice(0, 4).map(({ meeting, risk }) => ({
        type: 'meeting' as const,
        id: meeting.id,
        title: meeting.title,
        evidence: risk.evidence || risk.description,
      })),
      missingInfo: [],
    };
  }

  // 4. Backend / engineering ownership starter question
  if (q.includes('backend') || q.includes('database') || q.includes('engineering') || q.includes('cluster')) {
    const engMeetings = ws.meetings.filter(
      (m) =>
        m.department.toLowerCase().includes('eng') ||
        /backend|api|webhook|database|cluster|rds/i.test(`${m.title} ${m.summary} ${m.rawTranscript}`)
    );
    const engTasks = ws.tasks.filter((t) =>
      /backend|database|webhook|telemetry|api|oidc|cluster/i.test(`${t.title} ${t.description} ${(t.tags ?? []).join(' ')}`)
    );
    return {
      answer:
        `[Precomputed Demo Response] Engineering & backend responsibilities found across sample records:\n\n` +
        engTasks
          .slice(0, 5)
          .map(
            (t) =>
              `• ${t.title} — Owner: ${t.owner} (Due: ${t.deadline}, Status: ${t.status.replace('_', ' ')})`
          )
          .join('\n') +
        `\n\nNote: The staging connection-pool benchmark still has no confirmed backend owner.`,
      citations: [
        ...engMeetings.slice(0, 2).map((m) => ({
          type: 'meeting' as const,
          id: m.id,
          title: m.title,
          evidence: m.decisions[0] || m.summary.slice(0, 140),
        })),
        ...engTasks.slice(0, 3).map((t) => ({
          type: 'task' as const,
          id: t.id,
          title: t.title,
          evidence: `Owner: ${t.owner} • Due: ${t.deadline}`,
        })),
      ],
      missingInfo: ['No explicit owner assigned to "Run staging connection-pool benchmark prior to primary cluster resize".'],
    };
  }

  // 5. Decisions summary starter question
  if (q.includes('decision') || q.includes('this week') || q.includes('agreed')) {
    const decided = ws.meetings.filter((m) => (m.decisions ?? []).length > 0);
    return {
      answer:
        `[Precomputed Demo Response] Confirmed decisions recorded across ${decided.length} sample meetings:\n\n` +
        decided
          .slice(0, 4)
          .map((m) => `• ${m.title} (${m.date}): ${m.decisions.join(' ')}`)
          .join('\n'),
      citations: decided.slice(0, 4).map((m) => ({
        type: 'meeting' as const,
        id: m.id,
        title: m.title,
        evidence: m.decisions[0],
      })),
      missingInfo: [],
    };
  }

  // General keyword fallback across sample records
  const matchedMeetings = ws.meetings.filter(
    (m) =>
      q.includes('meeting') ||
      m.title.toLowerCase().split(/\s+/).some((w) => w.length > 3 && q.includes(w)) ||
      m.summary.toLowerCase().split(/\s+/).some((w) => w.length > 4 && q.includes(w))
  );

  const matchedTasks = ws.tasks.filter(
    (t) =>
      q.includes('task') ||
      q.includes('deadline') ||
      q.includes('urgent') ||
      q.includes('pending') ||
      q.includes('who') ||
      t.title.toLowerCase().split(/\s+/).some((w) => w.length > 3 && q.includes(w)) ||
      t.owner.toLowerCase().split(/\s+/).some((w) => w.length > 2 && q.includes(w))
  );

  const citations: AssistantCitation[] = [
    ...matchedMeetings.slice(0, 3).map((m) => ({
      type: 'meeting' as const,
      id: m.id,
      title: m.title,
      evidence: m.decisions[0] || m.summary.slice(0, 140),
    })),
    ...matchedTasks.slice(0, 4).map((t) => ({
      type: 'task' as const,
      id: t.id,
      title: t.title,
      evidence: `Owner: ${t.owner} • Due: ${t.deadline} • Status: ${t.status.replace('_', ' ')}`,
    })),
  ];

  if (citations.length === 0) {
    return {
      answer:
        '[Precomputed Demo Response] No matching sample meetings or tasks were found for that specific question. Create a free account to ask live Gemini AI questions over your own private meetings.',
      citations: [],
      missingInfo: [
        'No matching meeting transcripts, decisions, or task records found in the synthetic demo dataset.',
      ],
    };
  }

  const lines: string[] = [
    '[Precomputed Demo Response] Grounded strictly in the synthetic sample records of this Demo Workspace:',
  ];
  if (matchedMeetings.length) {
    lines.push(
      `\nMeetings referenced (${matchedMeetings.length}):\n` +
        matchedMeetings
          .slice(0, 3)
          .map((m) => `• ${m.title} (${m.date}): ${m.decisions[0] || m.summary}`)
          .join('\n')
    );
  }
  if (matchedTasks.length) {
    lines.push(
      `\nRelevant tasks (${matchedTasks.length}):\n` +
        matchedTasks
          .slice(0, 4)
          .map((t) => `• ${t.title} — Owner: ${t.owner}, Due: ${t.deadline}, Status: ${t.status.replace('_', ' ')}`)
          .join('\n')
    );
  }

  return {
    answer: lines.join('\n'),
    citations,
    missingInfo: [],
  };
}
