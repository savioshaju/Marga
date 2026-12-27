# Marga · Kishan branch

Marga helps people find Indian government service guidance, inspect the source and listen in their language.

## Run locally

Use a recent Node.js installation and npm. The first start downloads the pinned speech and transliteration assets.

```sh
cd language-demo
npm ci
npm run dev -- --port 3210
```

Open [Sources](http://127.0.0.1:3210/test/sources) or the [language playground](http://127.0.0.1:3210/test/language).

## What this branch includes

- Language detection, spelling assistance, transliteration and Mithi Tiny speech. See [language notes](language-demo/LANGUAGE-DETECTION.md).
- Three example questions per language across 11 languages. Switch languages in the header to update them.
- A [government service catalogue](language-demo/lib/sources/services.json) with 206 English records across 28 states. The 192 directory entries identify service pages or portals. Another 14 provide specific guidance. Coverage varies by state. District guidance applies only to the named district.
- A separate [16-rule catalogue](language-demo/lib/sources/government.json) for Kerala and national income certificate and driving licence guidance, with multilingual answers and citations.
- The sources page distinguishes local answers, Gemini Flash-Lite, cache hits, fallback templates and live government pages. Unsupported questions return a clarification or no verified answer.

Try “New ration card in Gujarat”, “Income certificate documents in Manipur” or “Land records in Uttar Pradesh”. Browse by state for the full list. These examples reflect common tasks. No search frequency data was available.

## Optional Gemini connection

Run Savio’s AI server separately. Set GEMINI_API_KEY only on that server. In language-demo/.env.local set SAVIO_AI_URL=http://127.0.0.1:3100/api/ai if that is the server address. Restart the demo after configuration changes. Keep credentials out of GitHub.

POST /api/rag accepts question and visitorId. The connector sends approved claims to the AI server and rejects changed wording apart from whitespace. Local templates still work without the server.

## Evidence and review

Live fallback checks selected income certificate questions against government pages for Hyderabad and Ahmedabad. It uses fixed searches and checks evidence on the destination page. It does not cover every district or service.

Successful lookups queue public evidence in language-demo/.language-data/review without the visitor ID or question. From language-demo, run `node scripts/review-government.mjs Hyderabad-apply` to recheck a pending entry. Compare the answer, jurisdiction and operative date with independent official evidence. If sources conflict, leave the item pending. Only after manual review, repeat with `--reviewed` to update approved-web.json. Approved web answers expire after 30 days. Review changes before publishing.

Run `python scripts/audit-services.py` with requests and beautifulsoup4 installed to recheck source listings. This checks listed evidence, not whether every downstream transaction works.

## Tests

Run `npx tsc --noEmit` and `npm test` from language-demo with Chrome installed. Set LIVE_GOV_TEST=1 to include live district lookups. Those tests require internet access.
