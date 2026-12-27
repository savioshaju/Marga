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

  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new AiError(data.error ?? "ai_off", data.message ?? "AI request failed");
  }
  return data as AiAnswer;
}
