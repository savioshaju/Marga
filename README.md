# Marga — Multilingual Public-Service Navigation Agent

- **Problem ID:** `HLT-AG-27`
- **Problem Title:** Multilingual public-service navigation agent
- **Team:** Signal Forge (`HLT-W26-BTRAU`)
- **Team Members:** Kishan Jayaprakash, Pranav Suresh, Savio Shaju, Vishakh M V
- **Live Link:** _TBD (Stage 1 — published by Savio on Vercel, Mumbai region)_

## Kishan Jayaprakash’s contributions

I built the multilingual question, retrieval and speech features for Marga. A user can type a question in their own script or in Roman letters, clarify the state, check the cited government rule and listen to the answer.

| Component | What I implemented | Technology |
| --- | --- | --- |
| [Language detection](language-demo/lib/language/detect.ts) | Detect 11 languages, handle short follow-ups and allow manual correction | TypeScript, script detection, character and word classifiers |
| [Text preparation](language-demo/lib/language/transliterate.ts) and [speech](language-demo/lib/voice/mithi.ts) | Suggest spellings, transliterate Romanized text and read answers aloud in the browser | IndicXlit, Mithi Tiny, React |
| [Retrieval](language-demo/lib/sources/rag.ts) | Combine exact keyword matches with semantic matches, filter by service and jurisdiction and check rule references against the local catalogue | BM25, Qdrant, Gemini Embedding 001, multilingual E5 small, ONNX Runtime |
| [Answer generation](language-demo/lib/sources/flash-lite.ts) | Give Flash-Lite verified claims and use a template if the response changes them | Gemini Flash-Lite, Next.js, Node.js |
| [Integration checks](language-demo/scripts/check-root.mjs) | Check state clarification, cited answers, retrieval providers and unsupported questions | Node.js assertions, Playwright for browser tests |

The supported languages are English, Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi and Odia. See [my module notes](language-demo/KISHAN.md) for more detail.

### Use the shared Qdrant cluster

I indexed the 16 eligible government rules with Gemini. The indexer verified the exact point count in `marga_rules_b7538853f84272f59457` (768 dimensions). The matching E5 fallback collection is `marga_rules_b84f1123982ecd6b4848` (384 dimensions). The [vector store](language-demo/lib/sources/vectors.mjs) derives each name from the model, dimensions and rule content. Recheck the collection names after updating the catalogue.

For this catalogue, teammates can skip indexing. Put the following in the repository root’s untracked `.env.local`, replacing the placeholders. Use a read-only key that can query both collections. Keep the write key with the index maintainer.

```dotenv
QDRANT_URL=<shared-cluster-https-url>
QDRANT_API_KEY=<read-only-key>
GEMINI_API_KEY=<server-key>
```

Run `npm run dev` from the root. Leave `RAG_EMBEDDINGS` unset for automatic Gemini selection. From a second terminal, run the following check against the running app. It can consume Gemini quota.

```sh
npm run test:rag -- --qdrant --gemini --flash-lite
```

The check covers 33 suggested questions in 11 languages. It requires hybrid Qdrant retrieval, verifies Gemini embeddings for answers with status `found` and requires at least one verified Flash-Lite response. A successful index count alone does not verify this request path.

To test E5 separately, set `RAG_EMBEDDINGS=local`, restart and run `npm run test:rag -- --qdrant --e5`. Remove the override and restart to restore automatic selection. E5 needs its local model assets even when the vectors are hosted.

## Run the integrated app

From a fresh clone with Node 22 or later and npm, run `npm run dev` in the repository root. Open [Ask](http://localhost:3000/ask). Try “How long does an income certificate take?” and answer the state question.

The first start installs missing dependencies, downloads the E5 model and speech assets, and verifies a pinned Qdrant release before extracting it with system `tar`. It needs internet access. Windows x64, macOS x64/arm64 and Linux x64/arm64 have release entries. No Docker or API keys are needed.

Development starts a private loopback Qdrant instance on a free port and indexes the current government rules. The app uses a temporary read-only key and combines vector matches with BM25. The database is disposable. A configured `QDRANT_URL` takes precedence and is never indexed at startup. When automatic setup fails, check the startup warning. E5 can run in memory, or BM25 can run alone if E5 is unavailable. Set `RAG_LOCAL_DB=required` to fail startup instead, or `RAG_LOCAL_DB=off` to skip the automatic database.

Use `npm run test:rag -- --qdrant` from a second terminal to require actual Qdrant responses. For supported hybrid answers, `vectorBackend` is `qdrant` or `memory`. Directory, template and live web answers can use other paths.

**Automatic Gemini selection.** Set either `GEMINI_API` or `GEMINI_API_KEY` on the server and restart. The latter takes precedence. Leave `RAG_EMBEDDINGS` unset or set it to `auto`. Eligible queries use Gemini Embedding 001 and Flash-Lite composes verified answers. With no key, multilingual E5 and templates work locally. The optional `SAVIO_AI_URL` is used only without a direct key. Set `RAG_EMBEDDINGS=local` to keep E5 while enabling Flash-Lite. Google receives public passages for indexing, filtered search text for embeddings and approved statements for composition. Requests may incur charges.

Development provisions separate E5 and Gemini Qdrant collections when configured. Gemini timeouts, quota errors and missing collections fall back to E5. Flash-Lite may format claims but must preserve every statement. Invalid responses fall back to templates. Check the running app with `npm run test:rag -- --qdrant --e5` without a key or `npm run test:rag -- --qdrant --gemini --flash-lite` with a key.

For hosted Qdrant, configure `QDRANT_URL` and a read-only `QDRANT_API_KEY` as server secrets. A provisioning operator can run `node language-demo/scripts/index-rag.mjs` from the prepared root with `QDRANT_WRITE_KEY` and the same encoder settings to populate both indexes. Production does not launch a database. Without a URL it uses in-memory vectors.

**Web evidence.** Marga checks supported official pages for missing details and explicit freshness requests. It can extract updated working days and validity for selected Kerala certificates and verify supported district and ITR-1 guidance. It cannot search every government service. If a current value cannot be confirmed, Marga gives an unknown answer with a suggested next step instead of guessing. Extracted updates are queued for review.

### Host and verify

Use a Node 22 host with the repository root as the working directory. Install with `npm ci`, build with `npm run build`, and start with `npm start`. Next listens on the host’s `PORT`. Keep the installed dependencies, `.next`, `.language-data/e5` and `public` together on the same platform. The first build needs internet access for model files. The live government fallback also needs outbound HTTPS. A static export cannot serve the API.

Run `npm run test:rag` against the local app, or `npm run test:rag -- https://your-host.example` against your deployment. It sends 45 public sample queries and checks that all 11 languages have cited hybrid answers and can decline unsupported questions. For shared hosting, set rate limits and keep any Qdrant credentials in the host’s secret settings.

## Problem & Solution

Citizens in India often receive government notices or forms in a language they do not read, with rules and deadlines split across separate pages. Translation alone explains words, not what to prepare first or whether a rule is still in force.

**Marga** ("path" in many Indian languages) is a multilingual paperwork planner. A citizen can ask by voice or text, or upload a notice/form in an Indian language, and get a step-by-step application plan in their own language with an official source line behind every step.

- **Core principle:** AI only reads and explains. Plain code decides, counts dates, cites official lines, and refuses unsafe requests.
- **Two journeys:**
  1. Driving licence renewal (national rules)
  2. Scholarship notice requiring an income certificate (starting with Kerala e-District rules)

## Stage Status

| Stage | Scope | Status |
|---|---|---|
| 1. Set up | PPT, empty Next.js app + live link, shared UI parts, landing page, shared examples, DB schema (`P1` applied & tested in Neon), starter README (`P9`) | In progress (Pranav core ready) |
| 2. Licence in English | Core planner, licence rules & engine (`P2`), automatic tests (`P3`), AI order, privacy shield, English UI, refusals, optional Google login/sign-up (`P10` Firebase + storage helpers ready; UI pages pending `main`) | In progress |
| 3. Second journey | Hindi, voice, OCR/notice reading, document checks, income certificate, email reminders (`P4` helpers ready; API/UI pending `main`), homepage (`P11` pending `main`) | In progress |
| 4. Everything else | More languages, rule watcher (`P5` logic ready), rule-change logic (`P6` `findChanges` ready), message check (`P7` logic ready), spam-form warning (`P8` logic ready), SMS/WhatsApp reminders, what-if switch, printed slip, form help, proof page | In progress |
| 5. Fix and test | Full tests, accessibility, no-AI mode verification, backup video, watcher set to `report_only` | Pending |
| 6. Write-up | Final README and slides | Pending |
| 7. Submit | Text fixes and final submission | Pending |

## Features (Planned)

- Voice and text input in supported Indian languages with live language switching (any language in, any language out)
- Notice/form upload (PDF, scan, photo) with client-side OCR first and confirmation before using extracted details
- "Do you have it?" document checklist and verification (type, cross-script name matching, readability, expiry)
- Ordered plan by **last safe day** (deadline minus official working days minus 2 spare days)
- Official source line, last-checked date, and rule status (`in_force`, `proposed`, `sources_differ`) on every step
- Daily rule watcher with human approval and "What changed for you" diff
- Strict refusals (OTPs, passwords, portal submission, altering dates, approval guarantees, unsupported services, hidden instructions)
- Message/forward checker, spam-form warning, optional email/SMS/WhatsApp reminders, printed slip, form help, file shrinker, what-if switch, proof page

## Privacy & Safety

- **No OTP or password requests:** Marga never asks for an OTP, password, PIN, or card number.
- **Optional login only:** Every feature works without an account. Optional sign-in uses Firebase Authentication with Google sign-in only (`signInWithPopup`).
- **On-device storage:** Uploaded papers, notices, birth dates, and each user's `Journey` and `Plan` stay in the browser on the user's device.
- **Minimal server database (Neon Postgres):** Only four tables exist — `saved_answers`, `daily_counts`, `reminders`, and `rule_checks`. No documents, names, Aadhaar numbers, or user accounts are stored in Postgres. Reminder contacts are deleted after the last reminder.
- **Privacy shield:** OTPs and Aadhaar numbers are masked before any text is sent to an AI API.
- **Firebase:** When a user chooses to log in with Google, Firebase stores only what Google provides (name, email, profile picture, and user ID). Nothing about papers, notices, or plans goes to Firebase.

## Environment Variables (Names Only)

Never commit values or secrets to the repository. Configure these in Vercel settings:

- `GEMINI_API_KEY`, `GROQ_API_KEY`, `SARVAM_API_KEY`
- `DATABASE_URL`
- `CRON_SECRET`
- `SENDGRID_API_KEY`, `SENDGRID_FROM`
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`
- `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
- `WATCHER_MODE` (`mark`, then `report_only` from Stage 5)

## Set-up

_To be completed once the Next.js + TypeScript app is initialized on `main`._

1. Apply [`lib/db/schema.sql`](lib/db/schema.sql) to your Neon Postgres database.
2. Add the environment variable names above to `.env.local` (never commit `.env.local`).
3. Run the app and tests (commands to be added in Stage 1/2).

## Test Results

- **Pranav unit & schema suite (`P3`):** `node --test tests/pranav.test.mjs` — **9/9 passing**
  - All 20 `RuleRecord` example JSONs + 8 shared example JSONs verified against schema keys and `SAMPLE_RULES`
  - `getRules` (`P2`), `findChanges` (`P6`), `checkMessage` (`P7` including Test 5), `checkForm` (`P8` 6 spam signs + real Form 2), `buildReminderRows` / `formatReminderMessage` (`P4`), `compareOfficialLine` / `computeRuleState` / `checkRuleUrl` (`P5` including `report_only`), and account/guest migration helpers (`P10`)
- **Neon Postgres (`P1`):** Schema applied with 4 tables (`saved_answers`, `daily_counts`, `reminders`, `rule_checks`), `CHECK` constraints, and 2 indexes; insert/read/delete verified.
- _Full end-to-end tests (`test_1`–`test_5`, refusals, rule change, reminder, spam form, AI off, landing page, login) to be added once all branches merge into `main`._

## Known Limits

- _TBD — document Twilio trial limits, free-tier AI daily caps, beta languages, and out-of-scope items (no live portal submission, no stored documents, no approval prediction, no open web scheme search, no handwritten documents)._

## Official Sources

- _TBD — populated from `rules/` and Kishan's verified official source list._

## AI Use Disclosure

AI tools were used during planning and implementation support, including drafting the shared schema (`Resources/HLT-AG-27_schema.md`) and initial starter type/example files. All code, rules, and official citations are reviewed and verified by the team before submission.
