# Kishan’s modules

## Run the integrated app

From a fresh clone with Node 22 or later and npm, run `npm run dev` in the repository root. Open [Ask](http://localhost:3000/ask) or [Sources](http://localhost:3000/test/sources). Try “How long does an income certificate take?” and answer the state question.

The first start installs missing dependencies, downloads the E5 model and speech assets, and verifies a pinned Qdrant release before extracting it with system `tar`. It needs internet access. Windows x64, macOS x64/arm64 and Linux x64/arm64 have release entries. No Docker or API keys are needed.

Development starts a private loopback Qdrant instance on a free port and indexes the current government rules. The app uses a temporary read-only key and combines vector matches with BM25. The database is disposable. A configured `QDRANT_URL` takes precedence and is never indexed at startup. When automatic setup fails, check the startup warning. E5 can run in memory, or BM25 can run alone if E5 is unavailable. Set `RAG_LOCAL_DB=required` to fail startup instead, or `RAG_LOCAL_DB=off` to skip the automatic database.

Use `npm run test:rag -- --qdrant` from a second terminal to require actual Qdrant responses. For supported hybrid answers, `vectorBackend` is `qdrant` or `memory`. Directory, template and live web answers can use other paths.

**Optional answer generation.** Set only `GEMINI_API_KEY` in the server environment or root `.env.local` and restart. Leave `RAG_EMBEDDINGS=local` for E5. No reindex or separate AI URL is needed. Eligible answers send only verified statements and the language to Gemini 3.5 Flash-Lite. It may format the statements as paragraphs or bullets. Claims and citations stay intact. Unavailable, unsafe or changed responses fall back to templates. Without the key the optional `SAVIO_AI_URL` integration still works if configured.

To verify a real model response, run `npm run test:rag -- --qdrant --flash-lite` against the configured development server. This makes billable model requests when a key is set. The check requires a verified Flash-Lite answer as well as Qdrant retrieval.

Production uses the root `.env.local` or host secrets. For hosted Qdrant, set `QDRANT_URL` and a read-only `QDRANT_API_KEY` for an indexed collection. The default encoder is multilingual E5. Switching **embeddings** to Gemini requires `RAG_EMBEDDINGS=gemini`, `GEMINI_API_KEY` and a matching separate index. Only the provisioning operator needs `QDRANT_WRITE_KEY`. Never share the entire environment file. Without a URL, production uses in-memory E5 and BM25. Production does not launch a database.

## Standalone demo and Qdrant provisioning

Use a recent Node 22 or later and Chrome. Run the commands from `language-demo`. The speech and transliteration assets download on first build or start. Deploy on a Node server with enough space for the browser assets, tokenizer and ONNX runtime.

```sh
npm ci
npm run rag:prepare
npm run rag:index
npm run build
npm start -- --port 3210
```

Use the server settings in [.env.example](.env.example). Configure the cluster REST URL and a read key for the server. Provide the write key only when provisioning the collection. Local Qdrant without authentication is supported on loopback. Never commit credentials. Use a fresh key if an existing one has been shared.

The default embedding model is quantized multilingual E5 small. Preparation checks both files against their pinned digests and places them under `.language-data/e5`. Inference runs on the server. Only vectors and filters are sent to Qdrant at query time. For Gemini, set `RAG_EMBEDDINGS=gemini` and `GEMINI_API_KEY` instead and rerun indexing. In that mode Google receives the public passages during indexing and filtered query text during searches. The optional existing answer service uses `SAVIO_AI_URL`.

Indexing processes the 16 government rules. The collection name depends on the model, dimensions and evidence. Rebuild it after changing those inputs and before switching a deployment. Older collections remain available for rollback. The directory uses exact local lookup, and web lookups only use fixed official sites. Sample rules are excluded from vector search.

The API returns `retrieval` as `hybrid`, `local` or `degraded`. BM25 scores approved source text, form identifiers and localized wording. The ranker combines that score with language-independent concepts and Qdrant similarities. State and service constraints, recognized form IDs and required conflict pairs bound the choices. Unknown answers contain speakable text, empty claims and no citations. Directory and live answers support changing the reading language. Some service titles, addresses, source quotes and shared UI strings retain English. State-dependent questions ask which state applies before searching. Reply with the state name in Ask or the source browser. A national question can use nationwide rules without a state. The live catalogue includes national and Kerala rules. A directory listing does not establish local fees or deadlines.

Before public release, use platform rate limits for the API, restrict Qdrant writes, monitor degraded responses, and review official sources and beta translations. The live district pages can change or be unreachable. This work does not deploy the team site.

## Team handoff

The root app imports the RAG API, Ask adapters and language tools directly. Run `npm run build` then `npm start` from the root for a production check. The shared picker has ten choices. The language and source tools also support Odia.

To test a running root server on port 3000, install the standalone test dependencies with `npm ci` in language-demo and run `npm run test:root` there with Chrome installed. This checks hybrid retrieval, state clarification, citations, refusals, supported documents and saved audio. The government fallback needs internet access.

- K1 through K5 use [sources](lib/sources/index.ts), [language helpers](lib/language/index.ts) and [date, number and name checks](lib/language/normalize.ts). Supplements include the ten shared dictionaries at 723628b. Odia has localized questions, help and refusal text with English fallback for some shared labels. Unrecognized names require confirmation. A phonetic match alone cannot verify identity.
- K6 uses browser recognition when available and Mithi for reading on Kishan’s pages. Browser recognition may use an online service. Keep private information out of dictation. Use the [language page](http://127.0.0.1:3210/test/language) for voice comparison. Run `npm run render:questions` with the standalone server on port 3210 to refresh the eleven confirmation clips. Run `npm run render:fixed` to refresh the 209 fixed prompts, including one per paper in each language. The Mithi player checks the exact text, voice and speed before playing a saved file. The shared page reader uses browser speech.
- K7 uses [six local refusal codes](lib/refusals/index.ts). Requests for unsupported services still allow verified directory links when an exact entry exists.
- K8 supplies [three sample scholarship texts](lib/sources/examples/scholarship.json) aligned with the team’s existing samples 05–07. College verification closes on 15 February 2027, before the 22 February application deadline. These are fictional examples.
- K9 runs `node scripts/check-readings.mjs PATH_TO_TEAM_PUBLIC_SAMPLES`. The 12 saved readings matched all 43 expected fields across English, Hindi, Malayalam and Tamil. For a separate synthetic check run `npm run check:ocr` with Chrome and the standalone demo running. The first run downloads Tesseract language packs. A single generated heading and date per language yielded 10 of 11 matching dates and 10 of 11 matching headings. Hindi read 15 as 55. Malayalam used an alternate spelling. A separate digits-only pass on the synthetic date region read all eleven dates correctly. Hindi and Malayalam remain flagged for human review on disagreement. This check does not modify the team OCR pipeline. Confirm uncertain dates against the original. Test real documents on the target devices before choosing an OCR provider.
- K10 provides [renewal field help](http://127.0.0.1:3210/form-help) with page links to [Form 2](https://mparivahan.parivahan.gov.in/docs/Form-2.pdf) and separately labelled Tamil sample 09. The guide covers 36 renewal-related fields and entries, with four more on the Tamil example. It excludes office-only questions and other services. It never collects field values.
- K11 has an [anonymous trial recorder](http://127.0.0.1:3210/test/trials). Keep it open while three independent users try the joined app and five people complete the timed comparison. Use the same task and success criteria each time. Export only real results. Physical phone checks, by-ear reviews, human language reviews and interviews require participants.

Run `npx tsc --noEmit` and `npm test` for the demo. Set `LIVE_GOV_TEST=1` for external pages. Set `TEST_LOCAL_QDRANT=1` only with an isolated test database on localhost port 16333. Never point the fixture test at a production database.

From the separate checkout of main with its locked dependencies installed, run `npx vitest run --config ABSOLUTE_PATH_TO_LANGUAGE_DEMO/scripts/team-check.mjs` and `node --test tests/pranav.test.mjs`. The Vitest resolver loads the demo modules in place of the sample imports without writing team files. The second suite uses Node's built-in runner.

## Passport, tax and web updates

The source browser and joined Ask page can explain the basic documents for a first Indian passport, ITR-1, instant e-PAN, Aadhaar enrolment, new licences and scholarship registration. See [the question guide](FAQ.md). These are reviewed reference entries with beta translations. [Passport Seva](https://passportindia.gov.in/AppOnlineProject/pdf/ApplicationformInstructionBooklet-V3.0.pdf#page=6) and [the Income Tax Department](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/ITR1-FAQ) provide the underlying requirements. Fees, personal tax calculations and special passport cases require separate evidence.

The server checks allowlisted official sites for supported unanswered district queries and ITR-1 attachment questions. A live answer requires matching evidence. A failed check leaves the question unanswered. Public evidence is queued under the running server's `.language-data/review` directory. Each distinct extracted version has a separate filename. A reviewer can compare the dated evidence with the linked page and update the district records in `lib/sources/approved-web.json`. Reviewed district entries expire after 30 days. Update national entries in `lib/sources/national.json` along with tests and translations. Rebuild after review. Only changes to the vector catalogue or embedding model require `npm run rag:index`. No web result can publish itself into that collection.
