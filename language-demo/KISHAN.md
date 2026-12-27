# Kishan’s modules

## Run and deploy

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

The API returns `retrieval` as `hybrid`, `local` or `degraded`. BM25 scores approved source text, form identifiers and localized wording. The ranker combines that score with language-independent concepts and Qdrant similarities. State and service constraints, recognized form IDs and required conflict pairs bound the choices. Unknown answers contain speakable text, empty claims and no citations. Directory and live answers support changing the reading language. Some service titles, addresses, source quotes and shared UI strings retain English. The Kerala and national rule catalogue is the default when a place is omitted. A directory listing does not establish local fees or deadlines.

Before public release, use platform rate limits for the API, restrict Qdrant writes, monitor degraded responses, and review official sources and beta translations. The live district pages can change or be unreachable. This work does not deploy the team site.

## Team handoff

The local joined build uses a separate clean checkout of `origin/main`. This integration was tested against `5c31e4c`. The build copies the app into a fresh ignored directory under `.language-data`, refuses file collisions, and connects the four shared interfaces in `lib/agent/parts/index.ts` through the build configuration. It also connects the Ask page to the retrieval API. It preserves the original planner for documents, plan steps and protected requests. Neither source checkout is rewritten. The checkout and the demo dependencies must remain installed while the server runs.

The prepared checkout lives at `.language-data/team-checkout`. On a new machine set `MARGA_MAIN_DIR` to a separate clean checkout at the fetched main revision and run `npm ci` there. In this directory run `npm ci`, `npm run prepare:voices` and `npm run rag:prepare`. Use the existing matching collection or provision it with the indexer. The server reads the demo's ignored environment file at startup. Never copy credentials into the staged app.

Run `npm run integrated:build` once per revision, then `npm run integrated:start`. In another terminal run `npm run integrated:test` against the local [Ask page](http://127.0.0.1:3220/ask). The test requires live hybrid search. The [source browser](http://127.0.0.1:3220/test/sources), [speech page](http://127.0.0.1:3220/test/language) and [form help](http://127.0.0.1:3220/form-help) include Odia alongside the ten shared navigation languages. The shared picker retains its original ten choices. The [trial recorder](http://127.0.0.1:3220/test/trials) opens separately. Each build creates its own directory and updates `.language-data/integrated.json` only after a successful build.

- K1 through K5 use [sources](lib/sources/index.ts), [language helpers](lib/language/index.ts) and [date, number and name checks](lib/language/normalize.ts). Supplements include the ten shared dictionaries at 5c31e4c. Odia has localized questions, help and refusal text with English fallback for some shared labels. Unrecognized names require confirmation. A phonetic match alone cannot verify identity.
- K6 uses browser recognition when available and Mithi for reading on Kishan’s pages. Browser recognition may use an online service. Keep private information out of dictation. Use the [language page](http://127.0.0.1:3210/test/language) for voice comparison. Run `npm run render:questions` with the standalone server on port 3210 to refresh the eleven confirmation clips. The player checks the exact text, voice and speed before playing a saved file.
- K7 uses [six local refusal codes](lib/refusals/index.ts). Requests for unsupported services still allow verified directory links when an exact entry exists.
- K8 supplies [three sample scholarship texts](lib/sources/examples/scholarship.json) aligned with the team’s existing samples 05–07. College verification closes on 15 February 2027, before the 22 February application deadline. These are fictional examples.
- K9 runs `node scripts/check-readings.mjs PATH_TO_TEAM_PUBLIC_SAMPLES`. The 12 saved readings matched all 43 expected fields across English, Hindi, Malayalam and Tamil. For a separate synthetic check run `npm run check:ocr` with Chrome and the standalone demo running. The first run downloads Tesseract language packs. A single generated heading and date per language yielded 10 of 11 matching dates and 10 of 11 matching headings. Hindi read 15 as 55. Malayalam used an alternate spelling. Confirm uncertain dates against the original. Test real documents on the target devices before choosing an OCR provider.
- K10 provides [renewal field help](http://127.0.0.1:3210/form-help) with page links to [Form 2](https://mparivahan.parivahan.gov.in/docs/Form-2.pdf) and separately labelled Tamil sample 09. It never collects field values.
- K11 has an [anonymous trial recorder](http://127.0.0.1:3210/test/trials). Keep it open while three independent users try the joined app and five people complete the timed comparison. Use the same task and success criteria each time. Export only real results. Physical phone checks, by-ear reviews, human language reviews and interviews require participants.

Run `npx tsc --noEmit` and `npm test` for the demo. Set `LIVE_GOV_TEST=1` for external pages. Set `TEST_LOCAL_QDRANT=1` only with an isolated test database on localhost port 16333. Never point the fixture test at a production database.

From the separate checkout of main with its locked dependencies installed, run `npx vitest run --config ABSOLUTE_PATH_TO_LANGUAGE_DEMO/scripts/team-check.mjs` and `node --test tests/pranav.test.mjs`. The Vitest resolver loads the demo modules in place of the sample imports without writing team files. The second suite uses Node's built-in runner.
