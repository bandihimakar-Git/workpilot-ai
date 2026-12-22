import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  MapPin,
  Play,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { isConfiguredEmail, isConfiguredUrl, siteConfig } from '../../config/siteConfig';
import { ArchitectureDiagram } from './ArchitectureDiagram';

export type PublicPageId = 'overview' | 'about' | 'architecture' | 'privacy' | 'contact';

interface PublicPageHeaderProps {
  kicker: string;
  title: string;
  description: string;
  onBackHome: () => void;
}

function PublicPageHeader({ kicker, title, description, onBackHome }: PublicPageHeaderProps) {
  return (
    <div className="border-b border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0C1222]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </button>

        <p className="mt-5 text-sm font-medium text-cyan-700 dark:text-cyan-400">{kicker}</p>
        <h1
          className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight"
          style={{ textWrap: 'balance' }}
        >
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>
      </div>
    </div>
  );
}

interface ActionCallbacks {
  onBackHome: () => void;
  onNavigate: (page: PublicPageId) => void;
  onEnterDemo: () => void;
  onGoToAuth: (tab: 'login' | 'register') => void;
}

export function AboutPage({ onBackHome, onNavigate, onEnterDemo }: ActionCallbacks) {
  const hasLinkedIn = isConfiguredUrl(siteConfig.developer.linkedinUrl);
  const hasGitHub = isConfiguredUrl(siteConfig.developer.githubUrl);

  return (
    <div>
      <PublicPageHeader
        kicker="About MeetSync AI"
        title="Turning raw meeting transcripts into structured, reviewable execution."
        description="MeetSync AI (running on the WorkPilot AI workspace) is an independent student portfolio project developed using AI-assisted development tools to explore practical AI workflows for modern teams."
        onBackHome={onBackHome}
      />

      <div className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6 sm:py-16">
        {/* Problem & Solution */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              The Business Problem
            </p>
            <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">
              Important commitments disappear inside long notes.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Project decisions, action items, deadlines, and delivery risks are frequently buried inside multi-page transcripts and chat logs. Turning those conversations into tracked tasks, follow-up emails, and management summaries takes repetitive manual effort and leaves teams prone to missed follow-ups or unclear ownership.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
            <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
              Proposed Solution
            </p>
            <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">
              Human-confirmed automation from transcript to task board.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              MeetSync AI analyzes meeting transcripts through a protected server-side Gemini pipeline and extracts structured summaries, decisions, risks, intelligence scores, and action items. Extracted tasks remain editable and reviewable before being promoted to a Kanban board, preventing duplicate records and keeping final accountability with the user.
            </p>
          </div>
        </section>

        {/* Target Users */}
        <section className="border-t border-slate-200 pt-10 dark:border-slate-800">
          <p className="text-sm font-medium text-violet-600 dark:text-violet-400">Target Users</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Designed for teams and reviewers evaluating applied AI.
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {[
              {
                title: 'Project & Operations Leads',
                body: 'Track decisions, overdue commitments, open risks, and meeting effectiveness across recurring team reviews.',
              },
              {
                title: 'Student & Startup Teams',
                body: 'Organize sprint discussions and action items into a searchable history and Kanban workflow without heavy enterprise tooling.',
              },
              {
                title: 'Internship Recruiters & Reviewers',
                body: 'Explore the complete product interactively through an isolated Demo Mode without creating an account or touching live data.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]"
              >
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Major AI Capabilities */}
        <section className="border-t border-slate-200 pt-10 dark:border-slate-800">
          <p className="text-sm font-medium text-cyan-700 dark:text-cyan-400">
            Major AI Capabilities
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Practical, grounded features built around real transcripts.
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {[
              {
                num: '01',
                title: 'Structured Meeting Extraction',
                body: 'Generates executive summaries, detected participants, discussion topics, confirmed decisions, unresolved questions, and action items with owner and deadline fields.',
              },
              {
                num: '02',
                title: 'AI Risk Detector',
                body: 'Identifies delays, missing ownership, resource limits, deadline conflicts, and blockers rated High, Medium, or Low, separating explicit transcript evidence from AI-inferred risks.',
              },
              {
                num: '03',
                title: 'Smart Task Prioritization & Conversion',
                body: 'Suggests priority levels from deadlines and transcript context, supports manual edits, and converts approved items to Kanban tasks with duplicate protection.',
              },
              {
                num: '04',
                title: 'Meeting Intelligence Score',
                body: 'Estimates meeting effectiveness out of 100 using a 5-part rubric (objectives, decisions, ownership, deadlines, resolution) with breakdown notes and improvement suggestions.',
              },
              {
                num: '05',
                title: 'Follow-Up Emails & Executive Reports',
                body: 'Drafts editable follow-up emails without sending automatically and produces structured reports exportable to CSV and PDF.',
              },
              {
                num: '06',
                title: 'Workspace-Grounded Q&A & Audio Input',
                body: 'Answers questions strictly against the signed-in user’s saved meetings and tasks with source references, plus optional short-clip audio transcription.',
              },
            ].map((cap) => (
              <div
                key={cap.num}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]"
              >
                <p className="font-mono text-xs font-semibold tabular-nums text-violet-600 dark:text-violet-400">
                  {cap.num}.
                </p>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                  {cap.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {cap.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Project Transparency Note */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Portfolio Project Transparency
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            MeetSync AI is an independent student portfolio project developed using AI-assisted development tools. It is intended to demonstrate full-stack application design, Firebase integration, structured prompting, and applied problem-solving rather than serve as a commercial enterprise service.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={() => onNavigate('architecture')}
              className="inline-flex items-center gap-1.5 text-cyan-700 hover:underline dark:text-cyan-400"
            >
              <span>Inspect Technical Architecture</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="inline-flex items-center gap-1.5 text-violet-700 hover:underline dark:text-violet-400"
            >
              <span>Read Privacy Policy</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Developer Section */}
        <section
          id="developer"
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#11182C]"
        >
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-700 dark:text-violet-400">
              <UserRound className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">Developer</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {siteConfig.developer.name}
              </h2>
              <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                {siteConfig.developer.title}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {siteConfig.developer.bio}
              </p>

              <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Focus Areas Demonstrated in This Project
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  <span>AI-assisted product development</span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span>Firebase integration</span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span>Prompt engineering</span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span>Application testing</span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span>Business problem-solving</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {hasLinkedIn ? (
                  <a
                    href={siteConfig.developer.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Linkedin className="h-4 w-4 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                    <span>LinkedIn</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <Linkedin className="h-4 w-4" aria-hidden="true" />
                    <span>LinkedIn · Not configured yet</span>
                  </span>
                )}

                {hasGitHub ? (
                  <a
                    href={siteConfig.developer.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Github className="h-4 w-4 text-violet-700 dark:text-violet-400" aria-hidden="true" />
                    <span>GitHub</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <Github className="h-4 w-4" aria-hidden="true" />
                    <span>GitHub · Not configured yet</span>
                  </span>
                )}
              </div>
              {(!hasLinkedIn || !hasGitHub) && (
                <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                  Optional LinkedIn and GitHub profile URLs can be added later in{' '}
                  <code className="font-mono text-[11px]">src/config/siteConfig.ts</code>.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-8 sm:flex-row sm:items-center dark:border-slate-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Want to walk through the app using synthetic sample data?
          </p>
          <button
            type="button"
            onClick={onEnterDemo}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Try Live Demo</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ArchitecturePage({ onBackHome, onNavigate, onEnterDemo }: ActionCallbacks) {
  return (
    <div>
      <PublicPageHeader
        kicker="Technical Architecture"
        title="How MeetSync AI connects the frontend, authentication, backend, AI, and database."
        description="Every component and guardrail shown below reflects the actual implemented codebase—no theoretical diagrams or unbuilt services."
        onBackHome={onBackHome}
      />

      <div className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6 sm:py-16">
        <ArchitectureDiagram />

        {/* End-to-End Request Flow */}
        <section>
          <p className="text-sm font-medium text-cyan-700 dark:text-cyan-400">Data &amp; Request Flow</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            What happens when a user analyzes a meeting.
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {[
              {
                step: '01',
                title: 'Authentication & Token Attachment',
                body: 'The user signs in via Firebase Authentication (Email/Password or Google). Email verification is checked before private routes or AI endpoints accept requests. API calls attach the short-lived Firebase ID token in the Authorization header.',
              },
              {
                step: '02',
                title: 'Protected Backend Validation',
                body: 'Express routes verify the Firebase ID token using firebase-admin, apply per-user in-memory rate limits, reject oversized or binary-corrupt payloads, and prevent duplicate concurrent submissions with SHA-256 request fingerprints.',
              },
              {
                step: '03',
                title: 'Server-Side Gemini AI Processing',
                body: 'The server calls @google/genai (gemini-3.5-flash-lite) using a server-only GEMINI_API_KEY and enforces a 45-second timeout. Meeting transcripts are treated as untrusted data inside structured extraction prompts.',
              },
              {
                step: '04',
                title: 'Cloud Persistence & Reporting',
                body: 'Structured results are saved from the authenticated client into Cloud Firestore under users/{uid}/... subcollections, validated by firestore.rules. Recharts views, CSV downloads, and dynamic jsPDF exports run client-side against those records.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11182C]"
              >
                <p className="font-mono text-xs font-semibold tabular-nums text-violet-600 dark:text-violet-400">
                  Step {item.step}
                </p>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Real Route & Guardrail Reference Table */}
        <section className="border-t border-slate-200 pt-10 dark:border-slate-800">
          <p className="text-sm font-medium text-violet-600 dark:text-violet-400">
            Implemented Endpoints &amp; Limits
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Verified backend routes and Firestore paths
          </h2>

          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#11182C]">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3 font-semibold">Protected Route</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Rate Limit</th>
                  <th className="px-4 py-3 font-semibold">Key Guardrail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700 dark:divide-slate-800 dark:text-slate-300 tabular-nums">
                <tr>
                  <td className="px-4 py-3 font-mono">POST /api/ai/analyze-meeting</td>
                  <td className="px-4 py-3">Summary, actions, risks, score</td>
                  <td className="px-4 py-3">25 / min</td>
                  <td className="px-4 py-3">20–100,000 chars, ID token, dedup</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono">POST /api/ai/transcribe-audio</td>
                  <td className="px-4 py-3">Short audio clip transcription</td>
                  <td className="px-4 py-3">15 / min</td>
                  <td className="px-4 py-3">Allowlisted audio MIME, max ~5MB clip</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono">POST /api/ai/draft-email</td>
                  <td className="px-4 py-3">Editable follow-up draft</td>
                  <td className="px-4 py-3">25 / min</td>
                  <td className="px-4 py-3">Sanitized meeting payload, dedup</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono">POST /api/ai/generate-report</td>
                  <td className="px-4 py-3">Meeting, task, or weekly report</td>
                  <td className="px-4 py-3">20 / min</td>
                  <td className="px-4 py-3">Server-computed metrics, dedup</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono">POST /api/ai/assistant</td>
                  <td className="px-4 py-3">Workspace-grounded Q&amp;A</td>
                  <td className="px-4 py-3">30 / min</td>
                  <td className="px-4 py-3">Max 2,000 char prompt, last 6 turns</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Firestore collections are scoped beneath <code className="font-mono">users/&#123;uid&#125;/</code> (<code className="font-mono">meetings</code>, <code className="font-mono">tasks</code>, <code className="font-mono">emails</code>, <code className="font-mono">reports</code>, <code className="font-mono">activity</code>, and <code className="font-mono">settings</code>), with unmatched paths denied by default in <code className="font-mono">firestore.rules</code>.
          </p>
        </section>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-8 sm:flex-row sm:items-center dark:border-slate-800">
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:underline dark:text-violet-400"
          >
            <span>Read Privacy Policy &amp; Prototype Limitations</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onEnterDemo}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Try Live Demo</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage({ onBackHome, onNavigate }: ActionCallbacks) {
  const sections = [
    {
      title: '1. What User Data Is Collected',
      paragraphs: [
        'When you create an account or sign in with Google, Firebase Authentication processes your email address, display name, authentication provider metadata, and unique user ID (UID). Within your workspace, the application stores profile details (name, email, role), preferences (theme, default email tone, organization label), meeting records (title, date, department, original transcript, AI-generated summary, participants, topics, decisions, action items, unresolved questions, risks, follow-up notes, and meeting score), tasks and subtasks, saved email drafts, generated reports, and workspace activity logs.',
        'If you use the optional live audio transcription feature, the recorded audio segment is sent temporarily to the backend and Gemini API to generate transcript text. The application does not save raw audio files into Cloud Firestore.',
        'Visitors using Demo Mode browse precomputed synthetic sample data in local browser memory only. Demo Mode does not collect personal information or write to Cloud Firestore.',
      ],
    },
    {
      title: '2. How Meeting Transcripts Are Processed',
      paragraphs: [
        'When you analyze a meeting while signed in, the transcript (up to 100,000 characters) is validated on the client and server, checked against invalid binary characters, and transmitted over HTTPS along with your Firebase ID token to the Express backend.',
        'The backend treats transcript text as untrusted user input inside structured prompts sent to the Gemini API. Once analysis finishes, the transcript and structured results are saved automatically to your own Cloud Firestore subcollection.',
      ],
    },
    {
      title: '3. How Gemini AI Is Used',
      paragraphs: [
        'Live AI features use Google’s @google/genai SDK (currently configured to model gemini-3.5-flash-lite) exclusively on the server. API credentials remain in server-side environment configuration and are never exposed in frontend code or downloadable exports.',
        'Gemini processes submitted transcripts to generate summaries, action items, risk classifications, rubric-based meeting scores, follow-up email drafts, report narratives, workspace-grounded Q&A answers (using relevant saved workspace context), and optional audio transcriptions. In Demo Mode, all AI-labeled outputs are precomputed sample responses rather than live Gemini calls.',
      ],
    },
    {
      title: '4. How Firebase Stores Information',
      paragraphs: [
        'Authentication sessions and user records are managed by Google Firebase Authentication and Cloud Firestore. Firestore security rules restrict workspace documents beneath users/{uid}/... so only the matching authenticated and email-verified user ID can read, write, or delete documents in those subcollections. Unmatched document paths are denied by default.',
        'Access controls reflect the implemented Firebase rules for this prototype. No system is completely immune to misconfiguration or vulnerabilities, and users should understand this app is not audited or certified for regulated enterprise data.',
      ],
    },
    {
      title: '5. How Users Can Delete Meetings and Data',
      paragraphs: [
        'Authenticated users can permanently delete individual meetings from the Meeting History view using the delete action and confirmation dialog, which removes the meeting document from Cloud Firestore. Users can also delete individual tasks, email drafts, reports, and activity entries directly in the workspace.',
        'Current prototype limitation: There is no automated self-service button to delete an entire user account and all linked subcollections in a single action. If you want a full account removed, delete your workspace records individually and contact the project administrator once contact details are configured.',
      ],
    },
    {
      title: '6. Third-Party AI and Cloud Data Processing',
      paragraphs: [
        'To operate live features, MeetSync AI transmits account data, meeting transcripts, selected meeting/workspace context, and optional audio clips to third-party infrastructure operated by Google (Firebase Authentication, Cloud Firestore, and the Gemini API).',
        'Processing, retention, logging, and abuse-monitoring practices on those platforms are governed by Google’s applicable Firebase, Google Cloud, and Gemini API terms of service and privacy policies. Because this project runs as a prototype, please assume standard API tier terms apply rather than custom enterprise zero-retention agreements.',
      ],
    },
    {
      title: '7. Limitations of This Prototype',
      paragraphs: [
        'MeetSync AI is an independent student portfolio prototype developed with AI-assisted tools. It does not offer formal privacy certifications, compliance guarantees (such as SOC 2, ISO 27001, HIPAA, or GDPR certification), uptime SLAs, or guaranteed long-term data retention.',
        'AI-generated summaries, action items, risk classifications, and meeting effectiveness scores can be incomplete or inaccurate and must always be reviewed by a human before acting on them. Intelligence scores are rubric-based estimates and are not objective employee performance evaluations. Server rate limits and duplicate-request guards are held in memory and reset when the server restarts.',
      ],
    },
  ];

  return (
    <div>
      <PublicPageHeader
        kicker={`Privacy Policy · Updated ${siteConfig.project.lastUpdated}`}
        title="How MeetSync AI handles account data, transcripts, and third-party AI processing."
        description="This policy accurately describes the implemented prototype without unsupported compliance, security, or privacy guarantees."
        onBackHome={onBackHome}
      />

      <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
        {/* Prominent Upload Warning */}
        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-700/60 dark:bg-amber-950/30"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Do Not Upload Confidential or Sensitive Information
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-amber-900/90 dark:text-amber-100/90">
                Do not upload confidential company information, trade secrets, personally identifiable information (PII), regulated financial/health/legal records, passwords, or sensitive meeting transcripts without explicit authorization. For evaluation or demonstration, use synthetic notes or the isolated Demo Mode instead.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {sections.map((section) => (
            <section
              key={section.title}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]"
            >
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {section.title}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {section.paragraphs.map((text, idx) => (
                  <p key={idx}>{text}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Questions CTA */}
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11182C]">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Questions about this prototype?
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                View configurable project contact details on the Contact page or review the Technical Architecture.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('architecture')}
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors"
            >
              <span>Contact</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactPage({ onBackHome, onNavigate, onEnterDemo, onGoToAuth }: ActionCallbacks) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const hasEmail = isConfiguredEmail(siteConfig.contact.email);
  const hasLinkedIn = isConfiguredUrl(siteConfig.developer.linkedinUrl);
  const hasGitHub = isConfiguredUrl(siteConfig.developer.githubUrl);
  const hasLocation = siteConfig.contact.location.trim().length > 0;

  const handleCopyEmail = async () => {
    if (!hasEmail) return;
    try {
      await navigator.clipboard.writeText(siteConfig.contact.email.trim());
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <div>
      <PublicPageHeader
        kicker="Contact"
        title="Get in touch about MeetSync AI."
        description="Contact details and profile links are intentionally configurable so the project owner can publish only verified channels."
        onBackHome={onBackHome}
      />

      <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Email Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-500/12 text-cyan-700 dark:text-cyan-400">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
              Direct Email
            </h2>
            {hasEmail ? (
              <div className="mt-2 space-y-3">
                <a
                  href={`mailto:${siteConfig.contact.email.trim()}`}
                  className="block break-all text-sm font-medium text-cyan-700 hover:underline dark:text-cyan-400"
                >
                  {siteConfig.contact.email.trim()}
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyEmail()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                No public email address is configured yet. To keep personal information private, this project intentionally avoids displaying placeholder or unverified email addresses.
              </p>
            )}
          </div>

          {/* Developer Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-500/12 text-violet-700 dark:text-violet-400">
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
              {siteConfig.developer.name}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {siteConfig.developer.title}
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {siteConfig.contact.availabilityNote}
            </p>
            {hasLocation && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{siteConfig.contact.location}</span>
              </p>
            )}
          </div>
        </div>

        {/* Social / Profile Links */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Professional Profiles
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Optional LinkedIn and GitHub links configured by the developer.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {hasLinkedIn ? (
              <a
                href={siteConfig.developer.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
              >
                <Linkedin className="h-4 w-4 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                <span>LinkedIn</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
              </a>
            ) : (
              <span className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <Linkedin className="h-4 w-4" aria-hidden="true" />
                <span>LinkedIn · Not configured yet</span>
              </span>
            )}

            {hasGitHub ? (
              <a
                href={siteConfig.developer.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
              >
                <Github className="h-4 w-4 text-violet-700 dark:text-violet-400" aria-hidden="true" />
                <span>GitHub</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
              </a>
            ) : (
              <span className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <Github className="h-4 w-4" aria-hidden="true" />
                <span>GitHub · Not configured yet</span>
              </span>
            )}
          </div>

          {(!hasEmail || !hasLinkedIn || !hasGitHub) && (
            <p className="mt-4 border-t border-slate-200 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Project owner note: Update <code className="font-mono">email</code>, <code className="font-mono">location</code>, <code className="font-mono">linkedinUrl</code>, and <code className="font-mono">githubUrl</code> in <code className="font-mono text-[11px]">src/config/siteConfig.ts</code> when ready to publish them.
            </p>
          )}
        </section>

        {/* Explore CTA */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-8 sm:flex-row sm:items-center dark:border-slate-800">
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="text-xs font-semibold text-violet-700 hover:underline dark:text-violet-400"
          >
            Read About MeetSync AI &amp; Developer Profile
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onEnterDemo}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Try Live Demo</span>
            </button>
            <button
              type="button"
              onClick={() => onGoToAuth('register')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
            >
              <span>Create Account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
