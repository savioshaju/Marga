import { askAi as runSavioAi, AiError } from "@/lib/ai";
import type { AiAnswer, AiRequest, Failure } from "./types";

/**
 * Connects Vishakh's agent `askAi` contract to Savio's `lib/ai` fallback order
 * (`saved` -> `code` -> `flash_lite` -> `gemma` -> `groq` -> `sarvam`).
 */
export async function askAi(request: AiRequest): Promise<AiAnswer | Failure> {
  if (request.text === null && request.image === null) {
    return { error: "bad_request" };
  }
  try {
    const res = await runSavioAi({
      job: request.job,
      lang: request.lang,
      text: request.text,
      options: request.options,
      rules: request.rules,
      image: request.image,
      visitorId: request.visitorId,
    });
    return {
      text: res.text,
      reading: res.reading as AiAnswer["reading"],
      answeredBy: res.answeredBy,
      left: res.left,
    };
  } catch (err) {
    if (err instanceof AiError) {
      return { error: err.code as Failure["error"] };
    }
    return { error: "ai_off" };
  }
}
