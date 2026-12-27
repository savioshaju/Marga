# Marga | Multilingual government services

I built the language tools, voice playback and retrieval-augmented generation (RAG) prototype in this branch. The goal is to help people ask questions in familiar language, hear the answer and check the government source behind it.

## Language and voice

I added language detection for English, Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi and Odia. The [language playground](http://127.0.0.1:3210/test/language) supports Romanized input, spelling suggestions, transliteration and manual language selection. It uses conversation context to interpret short follow-ups and Mithi Tiny to read answers aloud in the browser.

On the [sources page](http://127.0.0.1:3210/test/sources), changing the interface language updates the three suggested questions. Users can inspect the official wording, follow citations and switch the reading language for supported answers.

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

## Review and testing

I added a review queue for public web evidence. It stores the source and proposed answer without the original question or visitor ID. To check a pending entry from the app directory, run `node scripts/review-government.mjs Hyderabad-apply`. Check the jurisdiction, effective date and an independent official source before repeating the command with `--reviewed`. Conflicting evidence stays pending. Approved web entries expire after 30 days.

From `language-demo`, run `npx tsc --noEmit` and `npm test` with Chrome installed. Set `LIVE_GOV_TEST=1` to include live government lookups. Run `python scripts/audit-services.py` with requests and beautifulsoup4 installed to recheck the listed evidence. The audit does not test downstream government transactions.

See the [language detection notes](language-demo/LANGUAGE-DETECTION.md) for model details and benchmark instructions.
