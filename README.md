# Marga | Multilingual government services

I built the language tools, voice playback and retrieval-augmented generation (RAG) prototype in this branch. The goal is to help people ask questions in familiar language, hear the answer and check the government source behind it.

## Language and voice

I added language detection for English, Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi and Odia. The [language playground](http://127.0.0.1:3210/test/language) supports Romanized input, spelling suggestions, transliteration and manual language selection. It uses conversation context to interpret short follow-ups and Mithi Tiny to read answers aloud in the browser.

On the [sources page](http://127.0.0.1:3210/test/sources), changing the interface language updates the three suggested questions. Users can inspect the official wording, follow citations and switch the reading language for supported answers.

### How I detect the language of a message

The [detector](language-demo/lib/language/detect.ts) considers the script, words and short character sequences in the message. A Hindi/Marathi classifier helps distinguish languages that share Devanagari. A separate classifier handles Latin text, including Indian languages typed in Roman letters. Common English service words carry less weight, so a phrase such as “income certificate” does not determine the language of an otherwise Malayalam question.

The language playground lets the user override the prediction. A confident new message can change the language. A short, uncertain follow-up can inherit the last compatible language. For example, try “Enikku sahayam venam”, select **Next message**, then type “evide?”. **New conversation** clears the draft, language context and replay buffer. The detector keeps the last accepted language in memory.

### Spelling and transliteration before speech

I keep the original draft separate from the editable text that will be spoken. The [transliteration code](language-demo/lib/language/transliterate.ts) checks local mappings and uses an IndicXlit worker for other eligible Roman words. The [spelling ranker](language-demo/public/spelling-rank.mjs) uses language-specific dictionaries. The repository includes ten compressed dictionaries and their [data attribution](language-demo/public/dictionaries/NOTICE.txt).

The aim is to preserve the wording while changing script. The preview lets users correct names or ambiguous spellings before playback. Native-script text, numbers, URLs, identifiers and common English service terms have preservation rules.

### Mithi Tiny text-to-speech (TTS)

I integrated Mithi Tiny into the browser so a user can hear typed text and retrieved answers. The [speech reader](language-demo/lib/voice/mithi.ts) handles audio generation and playback. The [reader hook](language-demo/lib/voice/useReader.ts) connects it to the interface.

- **Voice samples.** The repository includes 22 rendered WAV samples, one each for Charvi and Satvik in every supported language. Matching sample passages can play without generating new speech.
- **New text.** A reusable Web Worker runs the model for custom text. It receives the text, language, speaker and speed. The browser schedules the resulting 24 kHz mono audio chunks consecutively through the Web Audio API.
- **Controls.** The playground lets users change the speaker and speed. The reader supports pause, resume, stop and replay. The replay key includes text, language, speaker and speed so a changed selection cannot replay the previous configuration.
- **Reading an answer.** On the sources page, the reader speaks the answer text in the selected output language. Citation numbers and official links stay on screen. Editing the question stops playback and clears the previous replay.
- **Runtime setup.** The [asset preparation script](language-demo/scripts/prepare-voices.mjs) downloads pinned model and runtime files into the ignored public/mithi folder. It skips files already present. GitHub contains the integration, setup script and samples. A fresh installation needs network access to prepare the model files.

### How the suggested questions follow the interface language

I organized [suggestions.json](language-demo/app/test/sources/suggestions.json) by language code. Each entry contains a heading, a state directory label and three questions. The same topics appear in all 11 languages, covering income certificate processing time, required documents and driving licence renewal fees.

| Language | Code | Language | Code |
| --- | --- | --- | --- |
| English | en | Malayalam | ml |
| Hindi | hi | Tamil | ta |
| Telugu | te | Kannada | kn |
| Bengali | bn | Marathi | mr |
| Gujarati | gu | Punjabi | pa |
| Odia | or | | |

For example, switching from English to Malayalam changes “How long does an income certificate take in Kerala?” to “വരുമാന സർട്ടിഫിക്കറ്റ് ലഭിക്കാൻ എത്ര ദിവസം വേണം?” The [sources page](language-demo/app/test/sources/page.tsx) reads the selected language directly from the interface. It does not call an AI service to translate the suggestions.

The suggestions appear when the question box and result are empty. Selecting one submits its actual text through the same retrieval path as a typed question. **New question** clears the service context and restores the suggestions. The header selects the interface language, while the answer selector controls supported spoken and written answers. The state directory and live district results are currently in English.

## How the RAG prototype works

I built a [retrieval pipeline](language-demo/lib/sources/retrieve.ts) that matches questions to a service, location and topic. For example, after asking “How long does an income certificate take in Kerala?”, a user can ask “Validity?” without repeating the service.

1. The [RAG endpoint](language-demo/app/api/rag/route.ts) looks for a matching local service listing or rule. Retrieval uses keywords, aliases and conversation context.
2. The [answer generator](language-demo/lib/sources/answer.ts) checks the source version and builds cited claims from approved templates. It flags details that need office confirmation.
3. The [AI connector](language-demo/lib/sources/rag.ts) can send verified claims to a separate Gemini endpoint. It accepts only responses that preserve the claims verbatim apart from whitespace. If the service fails or changes the wording, the local answer remains available.
4. When local evidence is missing, the [web fallback](language-demo/lib/sources/web.ts) checks selected government pages. If the question is unclear or no verified evidence is available, the page asks for clarification or says “I don’t know.”

The page shows whether the answer came from the local catalogue, Gemini Flash-Lite, a saved response, a fallback template or a live government page.

## Knowledge base and current limits

| Collection | Coverage |
| --- | --- |
| [Government service listings](language-demo/lib/sources/services.json) | 206 English records across all 28 states, including 192 directory entries and 14 specific guidance records |
| [Versioned rules](language-demo/lib/sources/government.json) | 16 Kerala and national rules covering income certificates and driving licence renewal |
| Live government search | Selected income certificate questions for Hyderabad and Ahmedabad |

**RAG is a work in progress.** Coverage varies by state. A directory entry identifies where to go and may have no information about fees, eligibility or processing time. District guidance applies only to the district shown. Broader government search and translation of the English directory remain open work.

Try “New ration card in Gujarat”, “Income certificate documents in Manipur” or “Land records in Uttar Pradesh”.

## Run locally

Install Node.js and npm, then run the following commands from the repository root.

```sh
cd language-demo
npm ci
npm run dev -- --port 3210
```

The first start downloads speech and transliteration assets. Local retrieval works without an API key. For optional Gemini responses, configure the server endpoint used by the [connector](language-demo/lib/sources/rag.ts) in the local environment. Keep the Gemini key on the separate AI server.

## Hybrid retrieval and Gemini indexing

I combined BM25 keyword matching with semantic search across the 11 supported languages. The [retrieval code](language-demo/lib/sources/rag.ts) skips vector lookup for sensitive queries. For eligible questions, [Qdrant](language-demo/lib/sources/vectors.mjs) filters candidates by service and jurisdiction. The app checks each returned rule ID and version against the local catalogue before using its score. Answer generation runs separately, so a Flash-Lite answer alone cannot tell you which embedding model ran.

| Embedding model | Dimensions | Collection for the current 16 eligible rules |
| --- | ---: | --- |
| Multilingual E5 small (default) | 384 | `marga_rules_b84f1123982ecd6b4848` |
| Gemini embedding 001 | 768 | `marga_rules_b7538853f84272f59457` |

### Build and verify the Gemini index

From the repository root, install the language-demo dependencies and supply `QDRANT_URL`, `QDRANT_WRITE_KEY` and `GEMINI_API_KEY` in the indexing process environment. Keep secrets out of Git. Run these commands in PowerShell.

```powershell
$env:RAG_EMBEDDINGS = "gemini"
node language-demo/scripts/index-rag.mjs
```

The [indexer](language-demo/scripts/index-rag.mjs) embeds each eligible rule with `RETRIEVAL_DOCUMENT`, upserts the points and checks the exact count. Compare the printed collection and count with the table. Changes to the model, dimensions or indexed records produce a new collection name.

For serving, use a read-only `QDRANT_API_KEY` with the same URL and embedding selection. Gemini retrieval also needs a server-side `GEMINI_API_KEY`. Restart the app and try the three suggested questions in each language. Check for `retrieval: "hybrid"` and confirm the collection in Qdrant request logs.

On `kishan`, a vector request failure reports `degraded` and leaves local retrieval available. To switch to E5, set `RAG_EMBEDDINGS=e5` and restart with the local E5 assets and matching index available. Automatic Gemini-to-E5 retry is implemented on `main`.

## Review and testing

I added a review queue for public web evidence. It stores the source and proposed answer without the original question or visitor ID. To check a pending entry from the app directory, run `node scripts/review-government.mjs Hyderabad-apply`. Check the jurisdiction, effective date and an independent official source before repeating the command with `--reviewed`. Conflicting evidence stays pending. Approved web entries expire after 30 days.

From `language-demo`, run `npx tsc --noEmit` and `npm test` with Chrome installed. Set `LIVE_GOV_TEST=1` to include live government lookups. Run `python scripts/audit-services.py` with requests and beautifulsoup4 installed to recheck the listed evidence. The audit does not test downstream government transactions.

See the [language detection notes](language-demo/LANGUAGE-DETECTION.md) for model details and benchmark instructions.

### What I tested

| Check | What it verifies |
| --- | --- |
| [Suggested questions](language-demo/tests/suggestions.spec.ts) | Switch all 11 languages at 360 px width and verify that all 33 questions have matching local evidence. |
| [Speech](language-demo/tests/mithi.spec.ts) and [spoken answers](language-demo/tests/answers.spec.ts) | Exercise the Mithi reader and check for non-silent output across languages with browser-native speech disabled. |
| [Retrieval](language-demo/tests/retrieval.spec.ts) | Match native-script and Romanized questions to expected rule IDs. |
| [Directory](language-demo/tests/directory.spec.ts) | Check every record, reject misleading substitutions and open an example from each of the 28 state menus. |
| [Connector](language-demo/tests/rag.spec.ts) and [provider labels](language-demo/tests/provider.spec.ts) | Check fallback behaviour, changed facts, source links and the label shown for each answer. |

The phase-one run passed 40 tests with live government lookups enabled. The evidence audit matched 206 entries across 130 saved government pages. These checks establish what the implementation returned during testing. They do not guarantee that every government rule or external portal will remain current.
