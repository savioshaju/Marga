import type { AiAnswer, AiRequest } from "./types";
import { AiError } from "./types";

export * from "./types";

/**
 * Universal askAi helper.
 * On the server it calls runAiOrder directly; in the browser it calls POST /api/ai.
 */
export async function askAi(request: AiRequest): Promise<AiAnswer> {
  if (typeof window === "undefined") {
    const { runAiOrder } = await import("./server");
    return runAiOrder(request);
  }

  // Never keep a person waiting long: without an answer in time, plain code carries on alone.
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(request.job === "read" ? 45_000 : 12_000),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new AiError(data.error ?? "ai_off", data.message ?? "AI request failed");
  }
  return data as AiAnswer;
}
