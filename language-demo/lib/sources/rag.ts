import {directoryAnswer} from "./directory";
import { searchGovernment } from "./web";
import type { Lang } from "../language";
import { generateAnswer } from "./answer";
import { retrieveQuestion, type Service } from "./retrieve";

export type RagInput = {
  question: string;
  visitorId: string;
  lang?: Lang;
  previousLang?: Lang;
  defaultLang?: Lang;
  service?: Service;
  place?: "IN" | "IN-KL";
};

// Server only. SAVIO_AI_URL is the full URL of Savio's POST /api/ai.
export async function answerQuestion({question, visitorId, previousLang, defaultLang, ...context}: RagInput) {
  const entry=!context.place && directoryAnswer(question);
  if(entry) return entry;
  const result = await retrieveQuestion(question, {...context, lang: previousLang ?? context.lang});
  const answer = generateAnswer(result, context.lang ?? result.lang ?? defaultLang ?? "en");
  const local = {...answer, cards: result.cards, service: result.service, detectedLang: result.lang, answeredBy: "template"};
  if (answer.status === "unavailable" && question.length<=512 && !context.place) {
    return (await searchGovernment(question)) ?? local;
  }
  const url = process.env.SAVIO_AI_URL;
  if (!url || answer.status !== "found" || !answer.claims.length) return local;

  // Keep the raw question local. Savio's keyword shortcuts inspect text, not rules.
  const request = {
    job: "write", lang: answer.lang, visitorId, options: [], image: null,
    disabledModels: ["gemma", "groq", "sarvam"],
    rules: answer.claims.map(c => JSON.stringify(c)),
    text: "Compose the reply using every supplied text field verbatim in order. Separate fields with spaces or newlines. Output only the reply, without IDs or commentary.",
  };
  try {
    const response = await fetch(url, {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify(request), signal: AbortSignal.timeout(10000),
      redirect: "error", cache: "no-store",
    });
    if (!response.ok) return local;
    const data = await response.json();
    if (!["flash_lite", "saved"].includes(data?.answeredBy) ||
        typeof data.text !== "string") return local;
    const text = data.text.trim();
    // Spoken government guidance must keep every verified claim and citation.
    const normalize = (s: string) => s.replace(/\s+/gu, " ");
    if (normalize(text) !== normalize(answer.text)) return local;
    return {...local, text, answeredBy: data.answeredBy as "flash_lite" | "saved"};
  } catch {
    return local;
  }
}
