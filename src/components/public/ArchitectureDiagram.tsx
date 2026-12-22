import React from 'react';
import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  Cpu,
  Database,
  KeyRound,
  LayoutDashboard,
  Server,
  Shield,
} from 'lucide-react';

interface ArchNode {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  details: string[];
  accent: 'cyan' | 'violet';
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const primaryRow: ArchNode[] = [
  {
    id: 'ui',
    step: 'Layer 01',
    title: 'User Interface',
    subtitle: 'React 19 · TypeScript · Vite',
    details: [
      'Lazy-loaded workspace views',
      'Tailwind CSS v4 (light & dark)',
      'Transcript input & Kanban board',
    ],
    accent: 'cyan',
    icon: LayoutDashboard,
  },
  {
    id: 'auth',
    step: 'Layer 02',
    title: 'Firebase Authentication',
    subtitle: 'Identity & Session Layer',
    details: [
      'Email/Password & Google Sign-In',
      'Email verification required',
      'Signed ID tokens per API call',
    ],
    accent: 'violet',
    icon: KeyRound,
  },
  {
    id: 'backend',
    step: 'Layer 03',
    title: 'Protected Backend',
    subtitle: 'Express Server (server.ts)',
    details: [
      'requireVerifiedAuth token check',
      'Rate limits & input validation',
      'In-flight request deduplication',
    ],
    accent: 'cyan',
    icon: Server,
  },
];

const secondaryRow: ArchNode[] = [
  {
    id: 'gemini',
    step: 'Layer 04',
    title: 'Gemini API',
    subtitle: 'Server-Side @google/genai',
    details: [
      'Model: gemini-3.5-flash-lite',
      'API key kept strictly on server',
      'Analysis, risks, emails, Q&A, audio',
    ],
    accent: 'violet',
    icon: Cpu,
  },
  {
    id: 'firestore',
    step: 'Layer 05',
    title: 'Cloud Firestore',
    subtitle: 'Owner-Scoped Document Store',
    details: [
      'users/{uid}/ subcollections',
      'Default-deny firestore.rules',
      'Incremental history pagination',
    ],
    accent: 'cyan',
    icon: Database,
  },
  {
    id: 'analytics',
    step: 'Layer 06',
    title: 'Analytics & Reports',
    subtitle: 'Client-Side Visualization & Export',
    details: [
      'Recharts dashboards & compare',
      'Formula-safe CSV downloads',
      'Dynamic jsPDF executive exports',
    ],
    accent: 'violet',
    icon: BarChart3,
  },
];

function NodeCard({ node }: { node: ArchNode }) {
  const Icon = node.icon;
  const iconTone =
    node.accent === 'cyan'
      ? 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-400'
      : 'bg-violet-500/12 text-violet-700 dark:text-violet-400';
  const labelTone =
    node.accent === 'cyan'
      ? 'text-cyan-700 dark:text-cyan-400'
      : 'text-violet-700 dark:text-violet-400';

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`font-mono text-xs font-semibold tabular-nums ${labelTone}`}>
            {node.step}
          </p>
          <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
            {node.title}
          </h3>
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>
          <Icon className="h-4.5 w-4.5" aria-hidden={true} />
        </div>
      </div>

      <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
        {node.subtitle}
      </p>

      <ul className="mt-4 space-y-1.5 border-t border-slate-200 pt-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
        {node.details.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ArchitectureDiagram() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-8 dark:border-slate-800 dark:bg-[#0C1222]">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            System Architecture Diagram
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Matches the deployed MeetSync AI (WorkPilot AI) client, server, AI, and database layers.
          </p>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Verified HTTPS · Token-gated APIs · Owner-scoped storage
        </p>
      </div>

      {/* Row 1: Client -> Auth -> Protected Backend */}
      <div
        className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-stretch"
        role="group"
        aria-label="Client, authentication, and backend layers"
      >
        {primaryRow.map((node, index) => (
          <React.Fragment key={node.id}>
            <NodeCard node={node} />
            {index < primaryRow.length - 1 && (
              <div className="flex flex-col items-center justify-center py-1 text-slate-400 dark:text-slate-500">
                <ArrowDown className="h-4 w-4 lg:hidden" aria-hidden={true} />
                <div className="hidden lg:flex flex-col items-center gap-1 px-1">
                  <span className="text-[11px] font-medium whitespace-nowrap">
                    {index === 0 ? 'Sign In' : 'Bearer Token'}
                  </span>
                  <ArrowRight className="h-4 w-4 text-violet-500 dark:text-violet-400" aria-hidden={true} />
                </div>
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Vertical Bridge Connectors between Row 1 and Row 2 */}
      <div className="my-4 hidden lg:grid lg:grid-cols-3 lg:gap-6 px-6" aria-hidden="true">
        <div className="flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400">
          <ArrowDown className="h-4 w-4 rotate-180 text-cyan-600 dark:text-cyan-400" />
          <span className="text-[11px] font-medium">Read / Export Records</span>
        </div>
        <div className="flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400">
          <ArrowDown className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <span className="text-[11px] font-medium">Client SDK + Security Rules</span>
        </div>
        <div className="flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400">
          <ArrowDown className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <span className="text-[11px] font-medium">Structured JSON Calls</span>
        </div>
      </div>

      {/* Mobile divider arrow */}
      <div className="my-3 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 lg:hidden">
        <ArrowDown className="h-4 w-4 text-violet-500" aria-hidden={true} />
        <span>Downstream AI, storage, and reporting layers</span>
      </div>

      {/* Row 2: Gemini API <- Cloud Firestore -> Analytics & Reports */}
      <div
        className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-stretch"
        role="group"
        aria-label="AI processing, database storage, and analytics layers"
      >
        {/* Rendered left-to-right on desktop to align visually beneath Layer 01..03 */}
        <NodeCard node={secondaryRow[2]} />
        <div className="flex flex-col items-center justify-center py-1 text-slate-400 dark:text-slate-500">
          <ArrowDown className="h-4 w-4 lg:hidden" aria-hidden={true} />
          <div className="hidden lg:flex flex-col items-center gap-1 px-1">
            <span className="text-[11px] font-medium whitespace-nowrap">Live Queries</span>
            <ArrowRight className="h-4 w-4 rotate-180 text-cyan-600 dark:text-cyan-400" aria-hidden={true} />
          </div>
        </div>
        <NodeCard node={secondaryRow[1]} />
        <div className="flex flex-col items-center justify-center py-1 text-slate-400 dark:text-slate-500">
          <ArrowDown className="h-4 w-4 lg:hidden" aria-hidden={true} />
          <div className="hidden lg:flex flex-col items-center gap-1 px-1">
            <span className="text-[11px] font-medium whitespace-nowrap">Saved Output</span>
            <ArrowRight className="h-4 w-4 rotate-180 text-violet-500 dark:text-violet-400" aria-hidden={true} />
          </div>
        </div>
        <NodeCard node={secondaryRow[0]} />
      </div>

      {/* Isolated Demo Mode Boundary */}
      <div className="mt-6 rounded-xl border border-dashed border-cyan-500/40 bg-cyan-50/50 p-4 dark:border-cyan-500/30 dark:bg-cyan-950/20">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden={true} />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Isolated Demo Mode Sandbox (Browser Memory Only)
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Visitors using Try Live Demo interact exclusively with precomputed synthetic sample records in React state. Demo Mode performs zero Firestore reads or writes and zero live Gemini API calls.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Diagram Legend */}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500/70" aria-hidden="true" />
          Client, Auth-Verified Backend &amp; Firestore Storage
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-violet-500/70" aria-hidden="true" />
          Identity, Gemini AI Processing &amp; Exports
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-0 w-4 border-t border-dashed border-cyan-500" aria-hidden="true" />
          Isolated Demo Mode Boundary
        </span>
      </div>
    </div>
  );
}
