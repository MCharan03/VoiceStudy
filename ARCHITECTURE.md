# VoiceStudy architecture

VoiceStudy is a voice-first understanding assessment system. It does not ask how
much a student studied; it asks them to explain a topic aloud, evaluates the
explanation against concept-level evidence, updates a persistent mastery
profile, and uses that profile to choose what to ask and revise next.

## 1. System architecture

```text
Browser (React + Vite)
  ├── Browser STT provider ──► transcript ─┐
  ├── Browser TTS provider ◄── spoken text ─┤
  └── Typed fallback ───────────────────────┤
                                            ▼
Express API (TypeScript)
  └── Orchestrator ── owns session state and agent order
        ├── Tutor agent          (explain, ground in material)
        ├── Assessment agent     (question generation)
        ├── Evaluation agent     (semantic answer judgement)
        ├── Profile agent        (concept mastery writes)
        ├── Adaptive agent       (next question from weakness)
        └── Revision agent       (targeted revision plan)
              │
              ├── Gemini provider (server-side structured JSON)
              ├── Demo provider   (deterministic, labelled)
              └── SQLite database (node:sqlite, WAL)
```

- **Frontend:** React 18, Vite, TypeScript, Tailwind, React Router.
- **Backend:** Node 22, Express 4, zod request validation.
- **Database:** SQLite through Node's built-in `node:sqlite` (`DatabaseSync`).
  No native build dependencies; the database is a single file (WAL mode).
- **AI:** Google Gemini REST API with `responseSchema` + zod validation, called
  only on the server. No key ⇒ DEMO MODE.
- **Voice:** replaceable browser providers behind `SttProvider` / `TtsProvider`
  interfaces in `client/src/services/speech/providers.ts`.

## 2. Agent contracts and orchestration

Agents never call each other directly. `server/src/agents/orchestrator.ts` owns
the sequence and is the only module the routes use.

| Agent | File | Responsibility | Output contract |
| --- | --- | --- | --- |
| Tutor | `agents/tutorAgent.ts` | Explain a doubt at the student's level; prefer supplied material; never invent facts | `tutorAgentOutputSchema` |
| Assessment | `agents/assessmentAgent.ts` | First/next question, hint, difficulty; avoid repeats | `Question` |
| Evaluation | `agents/evaluationAgent.ts` | Judge the transcript semantically; identify concepts, gaps, misconception, reasoning quality, confidence | `evaluationAgentOutputSchema` |
| Profile | `agents/profileAgent.ts` | Translate valid evaluation evidence into concept mastery | `MasteryRow[]` |
| Adaptive | `agents/adaptiveAgent.ts` | Pick next question from missing concept → weakest evidenced concept → difficulty trend | `Question` |
| Revision | `agents/revisionAgent.ts` | Build and persist explain → example → question plan from weaknesses | `revisionPlanSchema` |

### Start sequence

```text
POST /api/session/start
  → orchestrator loads/creates student, subject, topic, optional material, session
  → assessment agent selects the first question (Gemini or demo)
  → persist question + concepts
  → return question, sessionId, studentId, engine/demo flags
```

### Answer sequence

```text
POST /api/session/evaluate
  → ownership check (session belongs to x-student / body studentId)
  → evaluation agent → validated Evaluation (CORRECT / PARTIALLY_CORRECT /
    INCORRECT / MISCONCEPTION / INSUFFICIENT_INFORMATION)
  → persist answer + evaluation
  → profile agent updates concept_mastery (skipped for clarification)
  → adaptive agent selects next question using updated mastery
  → persist next question + concepts
  → return evaluation, nextQuestion, mastery deltas
```

Contradictory output is prevented by validating agent JSON with zod and by
recomputing `correctness` from the bounded score rather than trusting a
mismatched label. `understandingLevel` is derived from the validated evidence
(clarification → insufficient, detected misconception → misconception).

### Report sequence

```text
POST /api/session/report
  → server computes stats from submitted history (never trusts a client score total)
  → Gemini report or deterministic demo report
  → orchestrator merges persisted topic mastery, saves assessment (UPSERT)
  → revision agent creates revision_sessions row
  → report gains assessmentId, revisionId, conceptMastery levels
```

## 3. Mastery calculation

Mastery is concept-level, not `correct / total`.

- Each question carries concept tags. Every evaluated (non-clarification)
  answer produces evidence for each tag.
- Score update: first evidence sets the score; afterwards
  `score = round(previous × 0.60 + evidence × 0.40)`, minus 8 if the answer
  contains a specific misconception.
- Levels: `not_started` (no attempts), `weak` (<50), `developing` (50–69),
  `proficient` (70–84), `strong` (≥85 **and** at least 3 attempts).
- A single perfect answer therefore becomes `proficient`, never `strong`.
  Repeated misconceptions with a score below 60 force `weak`.
- Counts (`correct_count`, `partial_count`, `incorrect_count`,
  `misconceptions`) and `confidence = min(1, attempts / 5)` are stored.
- Difficulty trend: ≥80 raises by one step, <45 lowers by one step, otherwise
  unchanged.

Adaptive targeting divides work between two agents: the evaluation agent reports
what is missing, and the adaptive agent ranks missing concept first, then the
lowest-mastery concept with evidence, while discarding repeated question ids.

## 4. Data flow and persistence

Database file default: `server/data/voicestudy.db` (`DATABASE_PATH` overrides;
`:memory:` in tests). Schema: `server/src/db/schema.ts`.

```text
students 1─* sessions *─1 topics *─1 subjects
students 1─* materials *─1 topics
sessions 1─* questions *─1 answers 1─1 evaluations
topics   1─* concepts 1─* concept_mastery *─1 students
sessions 1─1 assessments
assessments 1─* revision_sessions *─1 topics
agent_events (observability)
```

Key integrity rules:

- Questions are keyed `(session_id, id)`, so deterministic demo ids can repeat
  across sessions without colliding.
- Answers are unique per `(session_id, question_id)`; re-submitting updates the
  transcript instead of duplicating evidence.
- Evaluations are unique per answer.
- Foreign keys cascade from student/session; `PRAGMA foreign_keys = ON`.
- Every profile read is scoped by `student_id`; session detail rejects another
  student's id with 404/403.

## 5. Voice pipeline

`client/src/services/speech/providers.ts` defines:

```ts
interface SttProvider { isSupported(); create(); mapError(code); }
interface TtsProvider { isSupported(); getVoices(); speak(text, options); cancel(); }
```

The active exports are `sttProvider` and `ttsProvider` (browser Web Speech).
Replacing a vendor means implementing those interfaces; components depend only
on the hooks and never on `webkitSpeechRecognition` directly.

Behavior:

- Microphone permission, `not-allowed`, `no-speech`, `audio-capture`, `network`
  and unsupported-browser states produce actionable, screen-reader-announced
  errors.
- Every question/evaluation is spoken automatically; text remains on screen.
- Typed answers are first-class; the assessment works with no microphone.
- If a cloud STT/TTS provider is added later, its credentials must live on the
  server, not in this browser module.

## 6. Study material

- The setup and tutor pages accept pasted text up to 20,000 characters.
- On session start it is stored in `materials`, linked to the session.
- Gemini prompts append the material with an instruction to prefer it and not
  contradict or invent beyond it.
- The demo tutor quotes the most relevant sentences and says explicitly that it
  is quoting the material, not generating an AI explanation.
- PDF extraction is not implemented; see README limitations.

## 7. Security model

- No hardcoded keys; `GEMINI_API_KEY` is read server-side only.
- `x-student-id` is an anonymous device-profile id, **not authentication**.
  Anyone with the browser can read that profile's history. This is documented in
  the UI and README.
- All request bodies are zod-validated with length limits (answer 6,000 chars,
  material 20,000, topic 120).
- Responses for profile endpoints are `private, no-store`.
- Security headers: `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`.
- In-memory per-IP rate limiting (default 240 requests/minute, configurable).
- Error responses hide internal details; expected failures use `AppError`
  codes, unexpected errors return a generic 500 and are logged.
- No file uploads are accepted, so no filesystem upload path exists.

## 8. Observability

- Structured server logs at startup and on agent fallback.
- `agent_events` records session starts, question selection, evaluations,
  mastery updates, misconceptions, assessments and revision plans.
- Student transcripts are never written to logs; event detail stores concept
  names, scores and engine, not raw answers.
- `GET /api/health` reports engine, demo flag, model and database mode.

## 9. Testing strategy

Deterministic demo providers keep tests independent of paid AI/voice APIs.

- Unit: mastery math, level bands, difficulty trend, evaluation classification
  (correct/partial/misconception/irrelevant/clarification), adaptive targeting,
  no repeats, strong-evidence difficulty rise.
- Integration/API: real Express server over an ephemeral port + in-memory SQLite
  — start → evaluate → mastery → report → dashboard/topic/session/history,
  cross-profile authorization, tutor material grounding, validation.
- End-to-end: a full simulated student journey of six questions, report,
  revision session, and history.
- Frontend (jsdom + Testing Library): setup validation/navigation/material,
  assessment missing-config state, report rendering with concept levels,
  microphone states and accessible labels.

Commands:

```bash
npm test        # 33 tests across 8 files
npm run typecheck
npm run build
```

## 10. Deployment

The production unit is one Node process serving the built SPA and API, with a
persistent volume for SQLite.

```bash
npm ci
npm run build
NODE_ENV=production DATABASE_PATH=/data/voicestudy.db npm start
```

Behind a reverse proxy set `CORS_ORIGIN` to the public origin, `TRUST_PROXY=1`
so rate limiting sees client IPs, and mount the SQLite directory on persistent
storage. Do not run multiple replicas against one SQLite file; move to a
client-server database before horizontal scaling.

## 11. Honest limitations

- Anonymous device profiles are not accounts; there is no login or cross-device
  sync.
- Demo mode is deterministic and English-only; its concept labels are generic
  for non-DBMS topics.
- Gemini output quality and real microphone/STT/TTS behavior cannot be verified
  without a key and a device microphone.
- Pasted text only; PDF upload/extraction is not implemented.
- SQLite is appropriate for a single instance, not a multi-tenant deployment.
