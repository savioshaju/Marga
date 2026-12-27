import type { AiAnswer, AiRequest, Failure } from "./types";

/** No AI is joined yet, so every request gets the same answer as when all free limits are used up. */
export async function askAi(request: AiRequest): Promise<AiAnswer | Failure> {
  return { error: request.text === null && request.image === null ? "bad_request" : "ai_off" };
}
