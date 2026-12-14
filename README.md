<div align="center">

![StudyAI Banner](./docs/assets/hero-banner.svg)

# StudyAI — AI Study Companion

**Upload PDFs or paste lecture notes to generate structured summaries, interactive flashcards, adaptive quizzes, and real-time learning analytics.**

[![Next.js 16](https://img.shields.io/badge/Next.js-16.3-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.2-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

</div>

---

## Overview

**StudyAI** is a full-stack Next.js 16 App Router application designed for focused, distraction-free active recall. It combines server-side PDF text extraction (`unpdf`), a multi-provider AI study-guide generator (Google Gemini, OpenAI, or a zero-config built-in NLP engine), HTTP-only authenticated sessions, and interactive progress tracking.

![StudyAI 4-Step Study Loop](./docs/assets/study-workflow.svg)

---

## Key Features

- **PDF & Notes Ingestion:** Drag-and-drop PDFs (up to 10 MB, validated by `%PDF-` header and parsed server-side with `unpdf`) or paste raw lecture notes.
- **Multi-Provider AI Study Engine:** Automatically generates a structured summary, key takeaways, interactive flip flashcards, and 5-question multiple-choice quizzes with explanations. Works out of the box with a deterministic local NLP engine, or upgrades seamlessly when `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured.
- **Interactive Flashcards:** Touch-friendly tap/click flip cards on mobile and hover/focus flip cards on desktop.
- **Focus-Mode Quiz Player:** Distraction-free quiz experience with keyboard shortcuts (`1–4` to pick an option, `Enter` to advance/submit), live elapsed timer, incomplete-submission confirmation modal, and celebratory confetti (`>= 70%`).
- **Progress & Streak Analytics:** Server-computed average score, personal best, weekly trend delta, active daily study streak, and interactive Recharts score-over-time area charts.
- **Global Library & Instant Search:** Press `Ctrl+K` / `⌘+K` anywhere in the workspace to search study guides by title, summary, or key points, or filter and sort your full collection on `/documents`.
- **Secure Authentication & Profile Controls:** `scrypt`-hashed passwords, HMAC-SHA256 signed HTTP-only session cookies, Next.js 16 `src/proxy.ts` route protection, password reset flow, notification center, light/dark themes, and account management.

---

## Workspace Preview

![StudyAI Workspace Preview](./docs/assets/features-preview.svg)

---

## Architecture

![StudyAI System Architecture](./docs/assets/architecture.svg)

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment (optional)

StudyAI runs immediately with zero API keys using its built-in NLP study engine and local persistent JSON database (`./data/studyai.db.json`). To customize secrets or connect Gemini / OpenAI:

```bash
cp .env.example .env.local
```

### 3. Run the development server

```bash
npm run dev
```

Open **http://localhost:3000** in your browser.

### Instant Demo Account

Click **"Try demo account"** on `/login`, or sign in with:

- **Email:** `demo@studyai.app`
- **Password:** `demo1234`

This loads 4 Computer Science study guides (Operating Systems, Database Normalization, OSI Model, Binary Trees) and 6 graded quiz attempts so you can explore the full dashboard, flashcards, quizzes, and analytics right away.

---

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `AUTH_SECRET` | Recommended | Dev fallback | Secret used to sign HMAC-SHA256 `studyai_session` cookies |
| `GEMINI_API_KEY` | Optional | — | Enables Google Gemini structured JSON study guide generation |
| `GEMINI_MODEL` | Optional | `gemini-2.5-flash` | Gemini model ID |
| `OPENAI_API_KEY` | Optional | — | Enables OpenAI structured JSON study guide generation |
| `OPENAI_MODEL` | Optional | `gpt-4o-mini` | OpenAI model ID |
| `DATA_DIR` | Optional | `./data` | Directory where `studyai.db.json` is persisted |

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health and active AI provider status |
| `POST` | `/api/auth/register` | Create account and issue HTTP-only session cookie |
| `POST` | `/api/auth/login` | Authenticate credentials (supports `rememberMe`) |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `GET` | `/api/auth/me` | Return authenticated user profile |
| `POST` | `/api/auth/forgot-password` | Generate time-limited password reset token |
| `GET` / `POST` | `/api/auth/reset-password` | Validate token / reset password |
| `PATCH` / `DELETE` | `/api/profile` | Update name, notifications, password, or delete account |
| `GET` / `POST` | `/api/documents` | List/search documents or upload PDF / paste text to generate guide |
| `GET` / `DELETE` | `/api/documents/[id]` | Fetch study guide + latest score, or cascade-delete document |
| `GET` | `/api/quizzes/[id]` | Fetch quiz and parent document metadata |
| `POST` | `/api/quizzes/[id]/submit` | Grade quiz server-side and record attempt duration & score |
| `GET` | `/api/results` | Fetch chronological quiz history |
| `GET` | `/api/stats` | Compute documents, attempts, averages, best score, and active streak |
| `GET` / `POST` | `/api/notifications` | List notifications or mark all as read |
| `POST` | `/api/demo/reset` | Restore sample study guides and quiz history |
| `POST` | `/api/demo/clear` | Clear workspace documents, quizzes, and results |

---

## Project Structure

```text
AI-Study-Partner-App/
├── docs/
│   └── assets/                  # Custom SVG diagrams for README
├── public/
│   └── icon.svg                 # App icon & PWA maskable icon
├── src/
│   ├── proxy.ts                 # Next.js 16 route protection proxy
│   ├── app/
│   │   ├── (app)/               # Authenticated workspace routes
│   │   │   ├── dashboard/       # Overview, stats, streak, recent guides
│   │   │   ├── documents/       # Full searchable library + [id] study guide view
│   │   │   ├── upload/          # PDF drag-and-drop + text ingestion studio
│   │   │   ├── quiz/[id]/       # Focus-mode quiz player & answer review
│   │   │   ├── history/         # Recharts analytics, trends & attempt history
│   │   │   └── profile/         # Account settings, password & data controls
│   │   ├── (auth)/              # Login, register, forgot-password, reset-password
│   │   └── api/                 # Next.js Route Handlers (auth, docs, quizzes, stats)
│   ├── components/              # AppShell, AuthShell, LandingPage, UI primitives
│   └── lib/
│       ├── api.ts               # Typed client SDK
│       ├── types.ts             # Shared TypeScript domain types
│       ├── server/              # auth.ts, pdf.ts, ai.ts, db.ts, http.ts
│       └── __tests__/           # Vitest unit & integration suites
├── .env.example
└── package.json
```

---

## Scripts & Testing

```bash
npm run dev      # Start Next.js development server
npm run build    # Create optimized production build
npm run start    # Start production server
npm run lint     # Run ESLint across the codebase
npm test         # Run Vitest unit & integration tests
```

---

## License

Built for focused learning and portfolio demonstration.
