# VoiceStudy

**Don't just study. Know what you understand.**

VoiceStudy is a voice-first AI learning and understanding-assessment platform for students in India. It includes a persistent student dashboard, topic-level concept mastery, a grounded voice tutor and targeted revision plans. The architecture is a central orchestrator with six specialised agents — see [ARCHITECTURE.md](ARCHITECTURE.md). A student picks a topic, answers questions **out loud**, and gets a concept-level picture of what they actually understand — not how long they studied.

Any subject and any topic work: type **Physics → Projectile motion**, **Economics → Demand and supply**, **Biology → Photosynthesis**, **History → Indian independence movement**, or keep the DBMS Normalization demo. The subject field is free text with optional suggestions; nothing is limited to a preset list.

- **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS
- **Backend:** Node.js + Express + TypeScript
- **AI:** Google Gemini (server-side, structured JSON output)
- **Voice:** Browser Web Speech API (recognition) + SpeechSynthesis (spoken responses)
- **Persistence:** SQLite (`node:sqlite`) for students, sessions, answers, evaluations, concept mastery, assessments and revision plans; LocalStorage mirrors the active session for offline resilience

---

## Table of contents

1. [Demo journey](#demo-journey-5-minutes)
2. [Project structure](#project-structure)
3. [Installation](#installation)
4. [Environment variables](#environment-variables)
5. [Local development commands](#local-development-commands)
6. [Demo mode and Gemini mode](#demo-mode-and-gemini-mode)
7. [API documentation](#api-documentation)
8. [How the adaptive assessment works](#how-the-adaptive-assessment-works)
9. [Accessibility](#accessibility)
10. [Features implemented](#features-implemented)
11. [Known limitations](#known-limitations)
12. [Verification performed](#verification-performed)
13. [Deployment](#deployment)

For the multi-agent design, data model, mastery mathematics, voice pipeline and testing strategy, read **[ARCHITECTURE.md](ARCHITECTURE.md)**.

---

## Demo journey (5 minutes)

The complete journey the MVP is built around:

1. Open the app → **Start learning** (or “Try DBMS Normalization”).
2. Study setup opens prefilled from your last session; the demo entry point presets **Database Management Systems → Normalization → Undergraduate → English**. Type any other subject and topic if you prefer. Press **Start voice assessment**.
3. The tutor asks one question at a time (for example: *“In your own words, what is database normalization, and what problem does it solve?”*).
4. Answer by microphone — or press **Type instead** and type, which is fully supported.
5. **Submit answer**. The backend returns a structured evaluation: score, correctness, concepts understood/missing, misconception, a plain-language explanation, encouragement and an adaptive follow-up question.
6. Continue answering. Weak answers get easier questions on the same concept; strong answers raise the difficulty.
7. Press **See my learning report** (or **End session now**) → topic-wise understanding, strengths, weak concepts, repeated mistakes and a revision plan.
8. Press **Start targeted revision** → a new session prioritises the weak concepts from the report.

The whole flow also works with **no Gemini API key** — that is DEMO MODE, and it is labelled as such everywhere.

---

## Project structure

```text
voicestudy/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── assessment/      # QuestionCard, EvaluationCard, TranscriptPanel, SessionProgress
│   │   │   ├── layout/          # AppShell (header, nav, footer, API mode badge)
│   │   │   ├── ui/              # Button/ButtonLink, Card styles, Badge, Alert, ScoreRing, icons
│   │   │   └── voice/           # MicButton, Waveform
│   │   ├── constants/           # subjects, levels, languages, storage keys
│   │   ├── hooks/               # useSpeechRecognition, useSpeechSynthesis, useHealth
│   │   ├── pages/               # Home, Dashboard, Setup, Assessment, Results, Topic, Tutor, History
│   │   ├── services/            # typed API client + replaceable speech providers
│   │   ├── types/               # shared API/domain types + Web Speech API declarations
│   │   ├── utils/               # storage, formatting, voice-command parsing, class names
│   │   ├── App.tsx              # routes: /, /setup, /assess, /results/:sessionId
│   │   ├── index.css            # Tailwind layers + accessible focus styles
│   │   └── main.tsx
│   └── tsconfig.json
├── server/
│   ├── data/                    # SQLite file lives here (git-ignored)
│   ├── src/
│   │   ├── agents/              # orchestrator + tutor/assessment/evaluation/profile/adaptive/revision
│   │   ├── db/                  # schema, connection, repository queries, mastery updates
│   │   ├── middleware/          # validation parsing + JSON error handler
│   │   ├── routes/              # session, learning dashboard/topic/history, tutor
│   │   ├── services/
│   │   │   ├── gemini.ts        # server-side Gemini REST client, structured JSON + retry
│   │   │   ├── prompts.ts       # tutor, evaluator, hint and report prompts
│   │   │   ├── demoEngine.ts    # deterministic rule-based demo evaluation
│   │   │   ├── demoBank.ts      # hand-written DBMS Normalization question bank
│   │   │   └── reportBuilder.ts # score, concept-mastery and mistake aggregation
│   │   ├── test/                # in-memory DB setup + ephemeral API server helper
│   │   ├── utils/errors.ts
│   │   ├── app.ts               # Express app factory (security headers, CORS, rate limit)
│   │   ├── config.ts            # env loading, port, database, Gemini config
│   │   ├── schemas.ts           # zod request validation + Gemini response schemas
│   │   ├── types.ts
│   │   └── index.ts             # server entrypoint (database migration + listen)
│   └── tsconfig.json
├── e2e/journey.test.ts          # full simulated student journey
├── ARCHITECTURE.md              # agent flow, data model, mastery math, testing strategy
├── vitest.config.ts             # unit / integration / frontend / e2e test config
├── Dockerfile                   # single-container production deployment
├── index.html
├── vite.config.ts               # React plugin + /api proxy to :3001
├── tailwind.config.js
├── postcss.config.js
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

---

## Installation

Requirements: **Node.js 22.5+** (built-in `node:sqlite`; tested with Node 22.23) and npm.

```bash
git clone <your-repo-url> voicestudy
cd voicestudy
npm install
cp .env.example .env      # optional: leave GEMINI_API_KEY empty for DEMO MODE
```

> On Windows PowerShell use `Copy-Item .env.example .env`. The app runs without a `.env` file too — it simply uses DEMO MODE.

---

## Environment variables

Create `.env` in the project root (never commit it — it is already in `.gitignore`).

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | No | *(empty)* | Google Gemini API key. When empty the server runs DEMO MODE. Server-side only; never sent to the browser. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Model used for questions, evaluation, hints and reports. |
| `GEMINI_API_BASE` | No | `https://generativelanguage.googleapis.com/v1beta` | Override only if you need a proxy/mirror. |
| `PORT` | No | `3001` | Express API port. The Vite dev server proxies `/api` here. |
| `DATABASE_PATH` | No | `server/data/voicestudy.db` | SQLite file. Use `:memory:` in tests or a mounted volume in production. |
| `CORS_ORIGIN` | No | `*` | Allowed origin(s), comma-separated. Set to the deployed frontend origin in production. |
| `RATE_LIMIT_PER_MINUTE` | No | `240` | Per-IP API limit; `0` disables it. |
| `TRUST_PROXY` | No | unset | Set to `1` behind a reverse proxy so rate limiting sees real client IPs. |

Get a key from <https://aistudio.google.com/app/apikey>. The key is only read by `server/src/services/gemini.ts`; the client never sees it.

`GET /api/health` reports whether the running server is using Gemini or demo mode, so you can confirm configuration without exposing the key.

---

## Local development commands

```bash
npm run dev        # API on http://127.0.0.1:3001 + Vite on http://127.0.0.1:5173
npm run dev:api    # API only (tsx watch)
npm run dev:web    # frontend only (Vite)
npm run typecheck  # TypeScript checks for client and server
npm run build      # typecheck + production build into dist/
npm start          # run the API and serve the built frontend from dist/
npm test           # Vitest: unit, agent, API integration, frontend and e2e (33 tests)
npm run test:e2e   # full simulated student journey only
```

Open **http://127.0.0.1:5173** in development. The Vite server proxies `/api/*` to `:3001`, so the frontend and backend are genuinely connected.

For the production-style run:

```bash
npm run build
npm start          # http://127.0.0.1:3001
```

### Browser support for voice

Speech recognition is provided by the browser (Chrome/Edge implement the Web Speech API; Safari support is partial; Firefox does not). Microphone access requires `localhost`/`127.0.0.1` or HTTPS. If recognition is unavailable or the microphone is blocked, the assessment automatically keeps working with **typed answers** and explains what happened.

---

## Demo mode and Gemini mode

The server chooses the engine per request based on `GEMINI_API_KEY`:

| Situation | Behaviour |
| --- | --- |
| No `GEMINI_API_KEY` | **DEMO MODE.** Deterministic sample questions and rule-based evaluations from a curated DBMS Normalization bank or the universal templates for any other subject/topic. Every response has `demoMode: true` and a `notice`; the UI shows a permanent demo banner. |
| Valid key | Gemini generates the question/evaluation/hint/report, validated with zod before it is returned. |
| Key set but Gemini fails (network, quota, invalid key, malformed JSON) | The request falls back to the demo engine, with `demoMode: true` and a notice naming the failure. The UI shows this notice instead of pretending it was AI. |

Demo evaluations are **not** AI evaluations. They match concept groups by keyword/idea patterns and adjust score by answer length, examples and detected misconceptions. They exist so the product can be demonstrated reliably and offline.

Session state is persisted server-side in SQLite. LocalStorage still caches the active session, but the dashboard, topic detail, report history and concept mastery come from the database.

The demo question bank contains eight DBMS Normalization questions (purpose/redundancy/anomalies, functional dependencies, 2NF and partial dependencies, 3NF and transitive dependencies, 3NF vs BCNF, denormalization trade-offs, decomposition, lossless join/dependency preservation), plus a targeted-revision variant about update anomalies. That bank is used only when the subject/topic is genuinely database-related (`DBMS`, `database`, `SQL`, or normalization in a computing/data context).

Every other subject and topic gets eight **universal question patterns** filled with the student's own subject and topic: definition and purpose, own-word explanation, step-by-step process, applied example, common mistake, comparison, limitation or edge case, and diagnosing a student who memorised without understanding. The patterns do not depend on a fixed syllabus, so demo mode works for Physics, Economics, Biology, History, Accountancy and anything else a student types.

Demo reports are still approximate: universal questions use generic concept labels (definition, purpose, example, reasoning, application), so use them as revision prompts rather than a precise mastery measure. Gemini mode generates subject-specific concepts.

---

## API documentation

Base URL: `/api` (development: `http://127.0.0.1:5173/api` via proxy, or `http://127.0.0.1:3001/api`).

All request bodies are JSON and validated with zod. Errors use this shape:

```json
{ "error": { "message": "Some fields are missing or invalid.", "code": "VALIDATION_ERROR", "details": { "issues": [{ "path": "topic", "message": "String must contain at least 2 character(s)" }] } } }
```

Status codes: `400` validation, `401` missing profile id, `403` profile mismatch, `404` unknown route/session, `429` rate limited, `500` unexpected server error. Gemini failures do **not** fail the request; they return a labelled demo fallback.

### New in the multi-agent build

| Endpoint | Purpose |
| --- | --- |
| `POST /api/session/start` | Creates a persisted student/topic/session (optional `studentId`, `sessionId`, `materialText`) and returns the first question. |
| `POST /api/session/evaluate` | Evaluates the transcript, persists answer + evaluation, updates concept mastery and returns the adaptive next question plus changed mastery. |
| `POST /api/session/report` | Persists the assessment and a revision plan; returns `assessmentId`, `revisionId` and concept mastery levels. |
| `POST /api/tutor/explain` | Tutor agent: grounded explanation, `usedMaterial`, `sourceExcerpt`, demo/AI flags. |
| `GET /api/learning/dashboard` | Streak, topics, understanding, strengths/weaknesses and revision plans. Requires `x-student-id`. |
| `GET /api/learning/topics/:id` | Concept-level mastery plus sessions for one topic. |
| `GET /api/learning/sessions/:id` | Persisted report and answer history for one session (owner only). |
| `GET /api/learning/history` | Recent sessions for the profile. |
| `POST /api/learning/profile` | Update the display name for the anonymous profile. |

`x-student-id` is an anonymous browser profile id, not authentication. It scopes server-side history and is documented as such in the UI.

### `GET /api/health`

```json
{
  "status": "ok",
  "engine": "demo",
  "demoMode": true,
  "model": null,
  "message": "DEMO MODE: no GEMINI_API_KEY configured...",
  "timestamp": "2026-11-29T16:29:22.663Z"
}
```

With a configured key: `engine: "gemini"`, `demoMode: false`, `model: "gemini-2.5-flash"`.

### `POST /api/session/start`

Generate the first diagnostic question.

```json
{
  "name": "Asha",
  "subject": "Database Management Systems",
  "topic": "Normalization",
  "level": "undergraduate",
  "language": "en-IN",
  "focusConcepts": ["BCNF", "Candidate keys"],
  "askedQuestionIds": []
}
```

`level`: `school | undergraduate | postgraduate | competitive`
`language`: `en-IN | hi-IN | kn-IN`
`focusConcepts` / `askedQuestionIds` / `name` are optional.

Response:

```json
{
  "question": {
    "id": "dbms-norm-1",
    "text": "Let's start simple. In your own words, what is database normalization, and what problem does it solve?",
    "difficulty": "easy",
    "conceptTags": ["Normalization purpose", "Data redundancy", "Anomalies"],
    "hint": "Think about the same student address being copied into five hundred rows."
  },
  "questionNumber": 1,
  "maxQuestions": 6,
  "subject": "Database Management Systems",
  "topic": "Normalization",
  "level": "undergraduate",
  "language": "en-IN",
  "engine": "demo",
  "demoMode": true,
  "notice": "DEMO MODE — deterministic sample questions and rule-based evaluation. Not a Gemini AI assessment."
}
```

### `POST /api/session/evaluate`

Evaluate a spoken transcript and get the next adaptive question.

```json
{
  "subject": "Database Management Systems",
  "topic": "Normalization",
  "level": "undergraduate",
  "language": "en-IN",
  "question": {
    "id": "dbms-norm-3",
    "text": "A marks table has columns (StudentID, CourseID, StudentName, Marks)...",
    "difficulty": "medium",
    "conceptTags": ["Partial dependency", "2NF"]
  },
  "transcript": "The key is StudentID and CourseID together, but StudentName depends only on StudentID. That is a partial dependency.",
  "questionNumber": 2,
  "focusConcepts": [],
  "askedQuestionIds": ["dbms-norm-1", "dbms-norm-3"],
  "history": [
    {
      "questionText": "...",
      "transcript": "...",
      "score": 100,
      "correctness": "correct",
      "conceptsUnderstood": ["reduces data redundancy"],
      "conceptsMissing": [],
      "misconception": null,
      "conceptTags": ["Normalization purpose"],
      "difficulty": "easy"
    }
  ]
}
```

Response:

```json
{
  "evaluation": {
    "score": 73,
    "correctness": "partially_correct",
    "conceptsUnderstood": ["2NF / partial dependency", "StudentName depends only on StudentID"],
    "conceptsMissing": ["decomposition into two tables"],
    "misconception": null,
    "explanation": "The key is the combination (StudentID, CourseID), yet StudentName depends only on StudentID — a partial dependency, so it violates 2NF. Split it into Students(StudentID, StudentName) and Marks(StudentID, CourseID, Marks).",
    "nextQuestion": "Explain the difference between 2NF and 3NF...",
    "feedback": "You have the main idea; one key detail is still missing.",
    "clarificationNeeded": false,
    "clarifyQuestion": null,
    "difficulty": "medium",
    "conceptTags": ["3NF", "Transitive dependency"]
  },
  "nextQuestion": {
    "id": "dbms-norm-4",
    "text": "Explain the difference between 2NF and 3NF, using an example of a table that is in 2NF but not in 3NF.",
    "difficulty": "medium",
    "conceptTags": ["3NF", "Transitive dependency"],
    "hint": "3NF is about non-key columns depending on other non-key columns."
  },
  "engine": "demo",
  "demoMode": true,
  "notice": "..."
}
```

`correctness` is always reconciled with `score` server-side (`>=75` correct, `45–74` partially correct, `<45` incorrect) so the numbers cannot contradict the label. When `clarificationNeeded` is true the client asks the student to repeat the answer instead of counting the attempt.

### `POST /api/session/question`

Fetch a new question without evaluating an answer (used by **Skip** and **Ask an easier question**).

```json
{
  "subject": "Database Management Systems",
  "topic": "Normalization",
  "level": "undergraduate",
  "language": "en-IN",
  "mode": "skip",
  "currentDifficulty": "hard",
  "focusConcepts": [],
  "askedQuestionIds": ["dbms-norm-1"],
  "history": []
}
```

`mode`: `next | skip | easier`. Response: `{ "question": {...}, "engine": "...", "demoMode": false }`.

### `POST /api/session/hint`

```json
{
  "subject": "Database Management Systems",
  "topic": "Normalization",
  "level": "undergraduate",
  "language": "en-IN",
  "question": "Why can over-normalizing a schema hurt performance?"
}
```

Response: `{ "hint": "Count how many tables one screen of data would need.", "engine": "demo", "demoMode": true }`.

### `POST /api/session/report`

```json
{
  "name": "Asha",
  "subject": "Database Management Systems",
  "topic": "Normalization",
  "level": "undergraduate",
  "language": "en-IN",
  "history": [ /* one HistoryItem per evaluated attempt, at least one */ ]
}
```

Response (abridged):

```json
{
  "report": {
    "generatedAt": "2026-11-29T16:35:00.000Z",
    "engine": "demo",
    "demoMode": true,
    "notice": "DEMO MODE — ...",
    "studentName": "Asha",
    "subject": "Database Management Systems",
    "topic": "Normalization",
    "level": "undergraduate",
    "language": "en-IN",
    "overallScore": 87,
    "confidence": "low",
    "questionsAnswered": 2,
    "breakdown": { "correct": 1, "partial": 1, "incorrect": 0 },
    "topicUnderstanding": [{ "topic": "Normalization", "score": 87, "questionsAnswered": 2 }],
    "concepts": [{ "concept": "2NF", "score": 73, "attempts": 1 }],
    "strongConcepts": ["Anomalies", "Data redundancy", "Normalization purpose"],
    "weakConcepts": ["decomposition into two tables"],
    "commonMistakes": [],
    "recommendations": [
      {
        "title": "Re-teach decomposition into two tables aloud",
        "detail": "Close your notes and explain ... for 60 seconds using one small Normalization example.",
        "focusConcept": "decomposition into two tables"
      }
    ],
    "summary": "Asha, you answered 2 questions on Normalization...",
    "encouragement": "Every spoken attempt makes the idea clearer...",
    "disclaimer": "Understanding scores are AI-estimated learning indicators based on spoken answers, not formal examination grades..."
  }
}
```

Strong concepts require mastery ≥85; weak concepts combine low-mastery question tags with concepts the evaluator explicitly marked as missing. `commonMistakes` only contains misconceptions that actually appeared in an answer.

---

## How the adaptive assessment works

1. **Question generation** — the first question is diagnostic (easy/medium). Every later question is chosen using the conversation history: the prompt asks Gemini to target missing concepts, keep the same concept when the score was low, and raise difficulty when recent scores are high. Demo mode applies the same policy with deterministic ranking (difficulty dominates, then focus/weak concept overlap, then bank order).
2. **Evaluation** — the transcript, question, topic, level, language and previous attempts are sent to Gemini with a JSON schema. The prompt explicitly forbids keyword-only grading, accepts alternative wording, and requires clarification when the answer is inaudible/ambiguous/off-topic.
3. **Mastery tracking** — the client stores every attempt locally and sends the history back. The server aggregates:
   - overall estimated understanding = mean of answer scores;
   - per-concept mastery = mean score of questions tagged with that concept;
   - breakdown of correct/partial/incorrect;
   - repeated misconceptions;
   - confidence, based on the number of answers (low <3, medium 3–4, high 5+).
4. **Report** — the server computes the statistics itself and asks Gemini for the narrative, strengths, weaknesses, mistakes and revision actions. Gemini can never change the computed score. Demo mode builds the report deterministically from the same statistics.

Scores are **AI-estimated learning indicators**, never formal examination grades. The disclaimer is shown on the assessment, the report, and the footer.

---

## Accessibility

Voice is the primary interaction, but never the only one.

- Large, high-contrast microphone button with explicit start/stop labels and `aria-pressed`.
- Spoken questions, feedback and explanations via `SpeechSynthesis`, with a visible **Stop audio** control and an on/off setting.
- Full typed-answer fallback; microphone permission/recognition failures are explained and offer **Type my answer instead**.
- Transcript is shown for confirmation before submission; the UI warns that speech-to-text can mishear technical words and asks the student to repeat when the answer is ambiguous.
- Semantic landmarks and headings, a skip link, visible strong focus rings, `aria-live` announcements for questions, listening state and evaluations, and labelled progress bars.
- Keyboard shortcuts during an assessment: **M** microphone, **R** repeat question/explanation, **H** hint (ignored while typing in a field).
- Spoken commands: “repeat the question”, “explain that again”, “give me a hint”, “ask an easier question”, “move to the next question” (plus a few Hindi/Kannada romanised variants).
- The learning report can be **read aloud** with one button and is structured with headings for screen-reader navigation.

---

## Features implemented

- Landing page with product explanation, how-it-works, features, accessibility notes, demo-mode explanation and a pre-filled DBMS Normalization demo entry point.
- Study setup with optional name, free-text subject with suggestions (any subject is accepted), free-text topic with suggestions, academic level, language (English/Hindi/Kannada), and focus-concept chips for targeted revision.
- Focus concepts are scoped to the report that produced them: changing the subject clears stale targeted-revision chips.
- Conversational assessment screen: large mic, live listening indicator and interim transcript, AI-speaking indicator, question progress and concept/difficulty chips.
- Voice controls: start/stop listening, repeat, hint, easier question, skip, interrupt TTS, hands-free auto-listen toggle, typed fallback.
- Real Web Speech recognition with permission/`not-allowed`/`no-speech`/`audio-capture`/`network` error handling and language selection.
- Gemini-backed evaluation with structured JSON: score, correctness, understood/missing concepts, misconception, explanation, feedback, clarification request and adaptive next question.
- Clarification loop: ambiguous or too-short answers are not scored as failures; the student is asked to repeat.
- Adaptive difficulty and weak-concept targeting across questions, using prior attempts.
- Server-side persistence in SQLite: students, subjects, topics, study material, sessions, questions, answers, evaluations, concepts, concept mastery, assessments, revision sessions and agent events. LocalStorage still mirrors the active session for resilience.
- Student dashboard (streak, topics, understanding, strengths/weaknesses, recent assessments, revision plans), topic detail page with mastery levels, study history and profile/voice settings.
- Voice tutor page that explains aloud, quotes supplied study material and links into a spoken assessment.
- Multi-agent pipeline with typed contracts: tutor, assessment, evaluation, profile, adaptive and revision agents behind one orchestrator.
- Results dashboard: overall score, confidence, answer breakdown, topic-wise score, concept-level mastery bars, strengths, weaknesses, common mistakes, revision plan, answer-by-answer review, read-aloud.
- Targeted revision session seeded from weak concepts.
- Labelled DEMO MODE with a deterministic DBMS Normalization bank, universal question patterns for any other subject/topic, and rule-based evaluation; Gemini failure falls back to it transparently.
- Request validation, JSON error handling, accessible loading/error/empty states, and server-side API key handling.
- Production build served by Express (`npm run build && npm start`).

---

## Known limitations

- **No live Gemini key was available while building this MVP.** The Gemini integration is implemented with structured output, validation, timeouts, retry and demo fallback, but it has not been exercised against the live API here. All testing used DEMO MODE. Set `GEMINI_API_KEY` and re-run a session to validate model output quality.
- **Demo mode is rule-based, not AI.** Its scoring is keyword/idea matching with length and misconception adjustments. It is English-only; non-English demo sessions say so in the notice. It is not a substitute for the Gemini path.
- Speech recognition depends on the browser and usually on a network service. Mixed-language (code-switching) recognition is not supported; Hindi/Kannada accuracy varies by browser, accent and microphone. The UI does not claim perfect accuracy and always offers typing.
- Hindi/Kannada **interface** copy remains English; questions/feedback are only translated in Gemini mode. Demo content is English.
- The demo bank covers DBMS Normalization in depth; other subjects use eight universal question patterns with generic concept labels. Universal demo scoring is keyword/idea matching, not subject-specific understanding.
- **Profiles are anonymous device ids, not accounts.** `x-student-id` scopes history but is not authentication; anyone using the browser can open that profile. There is no cross-device sync, login or password reset.
- SQLite is a single-instance database. Run one server replica per database file; move to PostgreSQL/MySQL before horizontal scaling.
- Study material supports pasted text only. PDF upload/extraction is not implemented.
- The in-memory rate limiter resets on restart and is per process; use a shared store for multi-instance deployments.
- Sessions default to at most **6 questions**; the report is only as reliable as that short sample (confidence is labelled accordingly).
- TTS voice availability and quality vary; some browsers require a user gesture before speaking. If speech is unavailable, all feedback remains on screen.
- Automated tests are deterministic and do not call Gemini or a real microphone. Live model quality and actual browser speech recognition still need manual verification with a key and a device.

---

## Verification performed

### Automated suite (current build)

- `npm test` — **8 test files, 33 tests, all passing** in DEMO MODE with in-memory SQLite:
  - mastery math/levels/difficulty (9), agent classification/adaptation (9), API integration (6), full e2e student journey (1), setup UI (3), assessment error state (1), results rendering (1), microphone states (3).
- Agent tests verify correct/partial/misconception/irrelevant/clarification classification, weak-concept targeting and difficulty rise; they assert the validated agent pipeline, not string matching alone.
- API journey verifies persisted session → evaluation → mastery row → report (`assessmentId`, `revisionId`, concept levels) → dashboard → topic → session detail → history, plus cross-profile 403/404 and material-grounded tutor.
- E2E journey answers six questions through the real HTTP API, finishes the report, then starts a targeted revision session and confirms it appears in history.
- `npm run typecheck` — client and server, clean (including tests).
- `npm run build` — production Vite build succeeds (63 modules).
- Live browser check: setup with pasted notes → typed answer → evaluation → report → dashboard (streak/sessions/strong concepts/revision plan) → tutor quoting the pasted notes. No console errors beyond React Router future-flag warnings.
- Persistence check: the dashboard still showed earlier sessions after the API watcher restarted, confirming the SQLite file survives process reloads.

### Earlier manual verification

- `npm run dev` — API and Vite start; `/api/health` works directly and through the Vite proxy.
- `npm run dev` — API and Vite start; `/api/health` works directly and through the Vite proxy.
- API journey: DBMS Normalization start → 5–6 adaptive evaluations → hint → easier question → report → targeted revision start (with weak concepts).
- Universal journey: **Physics → Projectile motion** start → 6 adaptive universal evaluations (difficulty rose easy → medium → hard) → hint → easier question → report → targeted revision; **Economics → Demand and supply** start/evaluate; **Biology → Photosynthesis** weak answer → report → targeted question on the missing concept; clarification still triggers on a one-word answer.
- Routing regressions: `Database Management Systems / Normalization` still returns `dbms-norm-1`, while `Physics / Normalization of units` returns a universal question instead of the DBMS bank.
- Validation: malformed start request → `400` with field-level issues; unknown API route → `404`; empty report history → `400`.
- Demo fallback: a server configured with a dummy key and an unreachable Gemini base returns labelled demo content instead of failing.
- Clarification: a one-word answer returns `clarificationNeeded: true` with a clarify question.
- Browser walkthrough (Chrome): home → pre-filled setup → assessment → typed answer → 100/100 evaluation → next question → partial answer (73/100, missing concept detected) → report → targeted revision with focus chips → new update-anomaly question. Keyboard shortcut `H` fetched and displayed a hint. No console errors.
- Browser walkthrough (custom subject): `/setup` → replaced the subject with **Economics** and topic with **Demand and supply** → stale DBMS focus chips cleared → assessment asked the universal definition question for that topic.
- Production server: `npm run build && npm start` serves the SPA, deep links (`/results/:id`) and hashed assets with correct content types.

Not tested: real microphone capture and real Gemini responses (no microphone access and no API key in the build environment). See the limitations above.

---

## Deployment

The app is a single Node service: Express serves `/api/*` and the built SPA from `dist/`.

```bash
npm ci
npm run build
DATABASE_PATH=/data/voicestudy.db CORS_ORIGIN=https://your-domain.example npm start
```

- Mount the SQLite directory on a persistent volume; the default path is `server/data/voicestudy.db`.
- Set `TRUST_PROXY=1` behind a reverse proxy and `CORS_ORIGIN` to the public origin.
- Add `GEMINI_API_KEY` as a server secret to enable AI mode; without it the app runs clearly labelled DEMO MODE.
- Voice input needs HTTPS (or localhost). Use the browser's Web Speech API; a cloud STT/TTS vendor can be added behind `client/src/services/speech/providers.ts` with its key held server-side.
- A `Dockerfile` is included: `docker build -t voicestudy . && docker run -p 3001:3001 -v voicestudy-data:/app/server/data -e GEMINI_API_KEY=... voicestudy`.
- Do not run multiple replicas against one SQLite file; use one instance or migrate to a client-server database.

---

## License

Built as a hackathon MVP. Add your preferred license before distributing.
