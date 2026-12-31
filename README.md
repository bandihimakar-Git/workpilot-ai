# WorkPilot AI (MeetSync AI)

**Intelligent meeting operations and business automation powered by React, Express, Firebase, and the server-side Google Gemini API.**

WorkPilot AI is an independent student portfolio project built by **Bandi Himakar** (B.Tech Computer Science, AI & Machine Learning) that turns raw meeting transcripts and spoken audio into structured summaries, grounded decisions, prioritized tasks, risk analyses, follow-up email drafts, executive reports, and workspace analytics.

> **Important Prototype Notice:** Do not upload confidential company information, personal data, or sensitive meeting transcripts without proper authorization. Treat AI-generated insights, meeting scores, and inferred risks as human-in-the-loop drafts to review before acting.

---

## Business Problem

Teams spend hours every week in operational, engineering, and planning meetings, yet critical outcomes are frequently lost across scattered notes:

- Action items lack clear owners or realistic deadlines.
- Project risks, blockers, and unresolved decisions go untracked until deadlines slip.
- Writing structured follow-up emails and executive reports after every meeting wastes time.
- Searching across weeks of past transcripts to check commitments or compare progress is manual and error-prone.

## Solution

WorkPilot AI provides a single, private workspace where each authenticated user can paste transcripts, upload `.txt` files, or record live meeting audio and transform conversations into verified, searchable operational records—complete with an isolated recruiter-friendly **Demo Mode** that requires no account and makes zero Firebase or live Gemini API calls.

---

## Key Features

### Live Authenticated Workspace
- **Firebase Authentication & Verification Gate**: Real Email/Password sign-up/login, Google Sign-In (`signInWithPopup` when enabled), email verification, password reset, persistent sessions via `onAuthStateChanged`, and clean logout that clears all workspace state from memory.
- **Meeting Analysis & Live Audio Capture**: Paste transcripts (up to 100,000 characters), upload text files, or capture microphone audio transcribed server-side using Gemini. Outputs structured executive summaries, topics, decisions, action items, unresolved questions, follow-up actions, and a 5×20 rubric **Meeting Intelligence Score** (explicitly labeled as an AI estimate).
- **Risk Center**: Classifies risks by severity (`high`, `medium`, `low`), category (delays, blockers, unresolved decisions, missing owners, resource limits, deadline conflicts), and source (`explicit` vs. `inferred`), paired with transcript evidence and recommended actions.
- **Task Manager & Duplicate Prevention**: Convert approved action items into tasks with automatic duplicate checking, priority rationale (`urgent`, `high`, `medium`, `low`), status tracking (`todo`, `in_progress`, `completed`), subtasks, tags, and overdue/due-soon reminders.
- **Follow-Up Email Assistant**: Generates tone-controlled drafts (`executive`, `collaborative`, `action_focused`) grounded strictly in saved meeting records (never sends emails automatically).
- **Reports & Business Analytics**: Interactive Recharts visualizations (responsive across mobile, tablet, and desktop) plus Meeting, Task Progress, and Weekly Summary reports exportable to **PDF** (`jsPDF`) and formula-safe **CSV**.
- **Global AI Workspace Assistant**: Natural-language search across your own saved meetings, transcripts, and tasks with verified record citations and explicit missing-info reporting.
- **Meeting Comparison & Activity History**: Compare two saved meetings side-by-side and review a per-account audit log of workspace actions.
- **Responsive Light & Dark UI**: Works across mobile (360px/390px), tablet (768px/1024px), and desktop (1440px) viewports with a collapsible mobile drawer, bottom quick navigation bar, accessible labels, and light/dark mode toggle.

### Isolated Recruiter Demo Mode
- Accessible from the **Try Live Demo** button on the public landing page with zero sign-up required.
- Uses clearly labeled synthetic sample data and precomputed AI outputs (`Demo Mode – Sample Data` banner shown throughout).
- Completely separated from authenticated accounts and makes no reads/writes to Cloud Firestore or live Gemini API endpoints.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, Recharts, Lucide Icons, Motion |
| **Exports** | jsPDF (PDF generation), safe CSV export with formula prefix neutralization |
| **Backend Server** | Node.js, Express 4, TypeScript (`tsx`) |
| **Authentication** | Firebase Authentication (Client SDK) + `firebase-admin` `verifyIdToken` (Server) |
| **Database** | Cloud Firestore with strict user-scoped Security Rules (`firestore.rules`) |
| **AI Processing** | Server-side `@google/genai` SDK (`gemini-3.5-flash-lite` for analysis/drafts/reports/search, `gemini-3.5-transcribe` for audio) |
| **Security Linting** | `@firebase/eslint-plugin-security-rules`, TypeScript (`tsc --noEmit`), `bun audit` |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser Client (React 19 + Vite + Tailwind)"]
        Landing["Public Landing Page\n(About, Architecture, Privacy, Contact)"]
        Demo["Isolated Demo Mode\n(Synthetic Data · Precomputed AI)"]
        AppUI["Authenticated Workspace\n(Dashboard, Analyzer, Tasks, Risks, Analytics, Reports)"]
    end

    subgraph Auth["Firebase Authentication"]
        FBAuth["Email/Password & Google Sign-In\n(Email Verification Gate)"]
    end

    subgraph DB["Cloud Firestore (default)"]
        Rules["firestore.rules\n(Default-deny · UID & email_verified checks)"]
        Data["/users/{uid}/\nsettings · meetings · tasks · emails · reports · activity"]
    end

    subgraph Server["Protected Express Backend (server.ts)"]
        Middleware["Auth Middleware (firebase-admin)\nID Token Check + Rate Limits + Payload Guards"]
        GeminiLayer["Gemini Service (server/gemini.ts)\nUntrusted Data Wrapping + 45s Timeout + Schema Validation"]
    end

    GeminiAPI["Google Gemini API\n(Server-only GEMINI_API_KEY)"]

    Landing --> Demo
    Landing --> FBAuth
    FBAuth -->|"ID Token + onAuthStateChanged"| AppUI
    AppUI -->|"Direct SDK (Auth-scoped)"| Rules --> Data
    AppUI -->|"POST /api/ai/* + Bearer ID Token"| Middleware
    Middleware -->|"Verified & Email-Verified"| GeminiLayer
    GeminiLayer --> GeminiAPI
    GeminiAPI -->|"Structured JSON"| GeminiLayer --> AppUI
```

## Meeting Intelligence Workflow

```mermaid
sequenceDiagram
    actor User
    participant UI as React Workspace
    participant Auth as Firebase Auth
    participant API as Express /api/ai/*
    participant AI as Google Gemini API
    participant FS as Cloud Firestore

    User->>Auth: Sign in & verify email
    Auth-->>UI: Session + ID Token
    User->>UI: Paste transcript / Upload .txt / Record audio
    UI->>API: POST /api/ai/analyze-meeting (Bearer ID Token)
    API->>API: Verify token, email_verified, rate limit & fingerprint
    API->>AI: Structured JSON prompt (untrusted data delimited)
    AI-->>API: Summary, decisions, tasks, risks, 5x20 score
    API-->>UI: Schema-validated JSON response
    UI->>FS: Save under /users/{uid}/meetings/{meetingId}
    FS-->>UI: Real-time snapshot confirmation
    User->>UI: Convert action items / Draft email / Export PDF or CSV
```

---

## Project Structure

```text
├── server.ts                    # Express server entry point (API routes + Vite dev / dist static serving)
├── server/
│   ├── auth.ts                  # firebase-admin ID token & email verification middleware
│   └── gemini.ts                # Server-side @google/genai integration, prompts & validation
├── src/
│   ├── App.tsx                  # Auth gate, Email Verification gate, lazy-loaded workspace router
│   ├── main.tsx                 # React entry point
│   ├── config/siteConfig.ts     # Public portfolio profile & optional configurable links/contact
│   ├── context/WorkspaceContext.tsx # Firebase Auth state, Firestore subscriptions & Demo Mode isolation
│   ├── data/demoWorkspace.ts    # Precomputed synthetic recruiter Demo Mode workspace
│   ├── lib/
│   │   ├── api.ts               # Authenticated client API helper with request deduplication
│   │   ├── exportUtils.ts       # PDF & CSV download utilities
│   │   ├── firebase.ts          # Firebase client initialization & readable error mapping
│   │   └── firestoreWorkspace.ts # Scoped Firestore CRUD & real-time snapshot listeners
│   └── components/
│       ├── LandingPage.tsx      # Public site, auth modal, Demo CTA & footer pages
│       ├── WorkspaceLayout.tsx  # Collapsible sidebar, top header, theme toggle & mobile bottom nav
│       ├── public/              # About, Technical Architecture, Privacy Policy & Contact views
│       └── views/               # Dashboard, Analyzer, History, Tasks, Risks, Compare, Reports, Analytics, Assistant, Email, Settings, Profile, Activity
├── firestore.rules              # Production Cloud Firestore security rules
├── firebase-blueprint.json      # Schema blueprint reference
├── firebase-applet-config.json  # Public Firebase Web App config (no private secrets)
├── public/favicon.svg           # Brand SVG favicon
├── .env.example                 # Placeholder-only environment variable template
└── .gitignore                   # Excludes env files, private keys, service accounts & local data
```

---

## Security & Data Isolation

- **Server-only Gemini API key**: `GEMINI_API_KEY` is read exclusively inside `server/gemini.ts` from `process.env`. It is never prefixed with `VITE_` or bundled into `dist/`.
- **Strict API protection**: Every `/api/ai/*` endpoint verifies the Firebase ID token and `email_verified` claim using `firebase-admin`, enforces per-user rate limits, caps payload sizes, rejects malformed JSON safely, and prevents concurrent duplicate requests via SHA-256 fingerprinting.
- **Cross-account Firestore isolation**: `firestore.rules` uses a global default-deny policy and restricts every collection (`/users/{uid}/*`) strictly to `request.auth.uid == userId` with strict schema validation and email verification gates.
- **No private credentials in Git**: `.env*` files, service account JSONs, private keys, debug logs, and local data folders are excluded by `.gitignore`. `firebase-applet-config.json` contains only standard **public** Firebase Web App identifiers required by the browser SDK—never a private key or admin credential.
- **Safe exports & rendering**: React rendering avoids raw HTML injection, and CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

---

## Local Installation & Setup

### Prerequisites
- **Node.js 20+** (or compatible runtime such as Bun)
- A **Firebase project** with:
  - **Authentication** enabled (Email/Password, and optionally Google Sign-In)
  - **Cloud Firestore** `(default)` database created
  - **`firestore.rules`** from this repository pasted and **Published** under *Firestore Database → Rules*
- A **Google Gemini API key** (configured server-side only)

### Steps
1. **Clone the repository and install dependencies**
   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Open `.env` and fill in your **server-side** values:
   - `GEMINI_API_KEY` — your Google Gemini API key
   - `PORT` — defaults to `3000`
   - `APP_URL` — your local or deployed app URL

   *(Do not commit `.env` to GitHub.)*

3. **Verify Firebase Web configuration**
   Confirm `firebase-applet-config.json` points to your intended Firebase project (it should only contain public Web App config fields, never service account credentials).

4. **Publish Firestore security rules**
   Open **Firebase Console → Firestore Database → Rules**, replace the editor contents with `firestore.rules`, and click **Publish**.

5. **Run in development mode**
   ```bash
   npm run dev
   ```
   The Express server mounts Vite middleware and runs on `http://localhost:3000`.

### Available Scripts
| Command | Purpose |
|---|---|
| `npm run dev` | Starts Express + Vite middleware development server on port `3000`. |
| `npm run build` | Builds the production frontend bundle into `dist/`. |
| `npm start` | Starts the production Express server (`NODE_ENV=production tsx server.ts`) serving `dist/` and `/api/*`. |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`). |
| `npx eslint firestore.rules` | Lints Firestore security rules with `@firebase/eslint-plugin-security-rules`. |

---

## Usage Guide

1. **Try Live Demo (No Account Needed)**: Click **Try Live Demo** on the landing page to explore sample meetings, risk detection, task tracking, analytics, reports, and the AI assistant preview using synthetic data.
2. **Create a Verified Account**: Register with an email address and password (or Google Sign-In if enabled in your Firebase project), click the verification link sent to your inbox, and select **I've Verified — Enter Workspace**.
3. **Analyze a Meeting**: Go to **New Meeting**, paste a transcript, upload a `.txt` file (max 200 KB), or record audio (under ~5 MB per clip). Review the extracted summary, decisions, risks, intelligence score, and prioritized action items.
4. **Save & Convert to Tasks**: Analyses auto-save to your private Cloud Firestore workspace with duplicate protection. Convert approved action items to the **Task Manager**.
5. **Track, Compare & Export**: Use **Risk Center**, **Compare Meetings**, **Analytics**, **Email Assistant**, and **Reports** to review progress and export PDF/CSV files.
6. **Configure Profile & Contact Info**: Update public portfolio links and contact info inside `src/config/siteConfig.ts` before publishing.

---

## Deployment Requirements

Because WorkPilot AI includes a **protected Express backend** (`/api/ai/*`) that keeps `GEMINI_API_KEY` private and verifies Firebase ID tokens, deploy it to a **Node.js full-stack host** (such as Google Cloud Run, Render, Railway, or Fly.io)—**not** a static-only host like GitHub Pages.

### Build & Start Configuration
- **Build Command**: `npm run build`
- **Start Command**: `npm start` (runs `NODE_ENV=production tsx server.ts`, serving both `/api/*` and the compiled `dist/` frontend)
- **Port Binding**: Reads `process.env.PORT` (defaults to `3000` locally; `Dockerfile` sets `8080` for Cloud Run) and listens on `0.0.0.0`.
- **Health Check Endpoint**: `GET /api/health` → returns `{ "ok": true, "service": "WorkPilot AI", "auth": "firebase", "database": "firestore" }`

### Quick Deploy Options
- **Google Cloud Run (`Dockerfile` included)**:
  ```bash
  gcloud run deploy workpilot-ai \
    --source . \
    --region asia-southeast1 \
    --allow-unauthenticated \
    --set-env-vars NODE_ENV=production \
    --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
  ```
  *(Or pass `GEMINI_API_KEY` via Cloud Run's Environment Variables / Secret Manager panel instead of committing it. Review Cloud Run free-tier quotas before deploying.)*
- **Render (`render.yaml` included)**:
  1. Push this repository to GitHub (`.gitignore` excludes `.env*` and private keys).
  2. In Render, choose **New → Blueprint** and select your repository (`render.yaml` configures `plan: free`, `buildCommand: npm install && npm run build`, `startCommand: npm start`, and `healthCheckPath: /api/health`).
  3. Enter `GEMINI_API_KEY` (and optional `APP_URL`) in the Render Environment panel—never in Git.

### Required Production Environment Variables
Set these in your hosting provider's **Environment / Secrets** settings (never in Git):

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes (for live AI) | Private Google Gemini API key used only on the backend. |
| `NODE_ENV` | Yes | Set to `production` so Express serves static files from `dist/`. |
| `PORT` | Optional | Automatically injected by most hosts (defaults to `3000`). |
| `APP_URL` | Optional | Public HTTPS URL of your deployed app. |

### Required Firebase Console Checklist
1. **Firestore Database Rules**: Ensure `firestore.rules` is published to the `(default)` database of your Firebase project.
2. **Authorized Domains**: Add your deployed hostname (and any preview domains) under **Authentication → Settings → Authorized domains**.
3. **Sign-In Providers**: Confirm **Email/Password** (and **Google**, if desired) are enabled under **Authentication → Sign-in method**.
4. **Free-Tier Considerations**: Keep Firebase Spark (free) and Gemini free-tier daily quota limits in mind. When Gemini quota limits are reached, the backend returns HTTP `429` cleanly without fabricating mock analysis results.

---

## License & Author

Independent student portfolio project by **Bandi Himakar** (B.Tech Computer Science, specializing in Artificial Intelligence & Machine Learning).
Optional LinkedIn, GitHub, and public contact details can be configured in `src/config/siteConfig.ts`.


## 📸 Project Screenshots

### 1. Application Preview
![Screenshot 1](./Screenshot%202026-12-22%20222513.png)

### 2. Application Interface
![Screenshot 2](./Screenshot%202026-12-23%20194446.png)

### 3. Feature Preview
![Screenshot 3](./Screenshot%202026-12-23%20194605.png)

### 4. Workspace Preview
![Screenshot 4](./Screenshot%202026-12-23%20194642.png)

### 5. Application Features
![Screenshot 5](./Screenshot%202026-12-23%20194819.png)

### 6. Workspace Features
![Screenshot 6](./Screenshot%202026-12-23%20195102.png)

### 7. Feature Demonstration
![Screenshot 7](./Screenshot%202026-12-23%20195123.png)

### 8. Latest Application Preview
![Screenshot 8](./Screenshot%202026-12-31%20200704.png)
