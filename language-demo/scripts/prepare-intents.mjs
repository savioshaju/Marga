import {writeFile} from "node:fs/promises";
import {localEmbedding, revision} from "../lib/sources/e5.mjs";

// Run after prepare-embeddings.mjs when the pinned E5 revision changes.
// Only public, language-independent intent labels. Never cache visitor text.
const questions = {
  fee: "What is the driving licence renewal fee in Kerala within the grace period?",
  medical: "At what age is a medical certificate required to renew a driving licence?"
};
const queries = {};
for (const [key, question] of Object.entries(questions)) {
  const vector = await localEmbedding(question, true, AbortSignal.timeout(30000));
  queries[key] = {question, vector: vector.map(n => Number(n.toFixed(7)))};
}
await writeFile(new URL("../lib/sources/e5-intents.json", import.meta.url),
  JSON.stringify({revision, queries}) + "\n");
