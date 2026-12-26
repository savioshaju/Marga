import { beforeEach, describe, expect, it } from "vitest";
import { runAiOrder } from "@/lib/ai/server";
import { resetMemoryStoreForTests, VISITOR_DAILY_LIMIT } from "@/lib/ai/store";
import { AiError, type AiRequest } from "@/lib/ai/types";

const baseWriteReq: AiRequest = {
  job: "write",
  lang: "en",
  text: "How many days does an income certificate take?",
  options: [],
  rules: ["income-days@1"],
  image: null,
  visitorId: "visitor-test-1",
};

describe("runAiOrder (S2 AI Order)", () => {
  beforeEach(() => {
    resetMemoryStoreForTests();
  });

  it("uses Gemma first, then saves answer for subsequent calls", async () => {
    const first = await runAiOrder(baseWriteReq, {
      runners: {
        gemma: async () => ({ text: "6 working days.", reading: null }),
        flash_lite: async () => ({ text: "From flash_lite", reading: null }),
        groq: async () => ({ text: "From groq", reading: null }),
      },
    });
    expect(first.answeredBy).toBe("gemma");
    expect(first.text).toBe("6 working days.");
    expect(first.left).toBe(VISITOR_DAILY_LIMIT - 1);

    // Second identical call must come from saved cache and not burn quota
    const second = await runAiOrder(baseWriteReq);
    expect(second.answeredBy).toBe("saved");
    expect(second.text).toBe("6 working days.");
    expect(second.left).toBe(VISITOR_DAILY_LIMIT - 1);
  });

  it("falls back from Gemma -> Flash-Lite -> Groq when earlier models fail or are off", async () => {
    const viaFlash = await runAiOrder(baseWriteReq, {
      disabledModels: ["gemma"],
      runners: {
        flash_lite: async () => ({ text: "Flash-Lite answer", reading: null }),
        groq: async () => ({ text: "Groq answer", reading: null }),
      },
    });
    expect(viaFlash.answeredBy).toBe("flash_lite");
    expect(viaFlash.text).toBe("Flash-Lite answer");

    const viaGroq = await runAiOrder(
      { ...baseWriteReq, text: "Different question" },
      {
        runners: {
          gemma: async () => {
            throw new Error("Gemma down");
          },
          flash_lite: async () => {
            throw new Error("Flash-Lite down");
          },
          groq: async () => ({ text: "Groq answer", reading: null }),
        },
      }
    );
    expect(viaGroq.answeredBy).toBe("groq");
    expect(viaGroq.text).toBe("Groq answer");
  });

  it("answers pick deterministically with plain code without using AI quota", async () => {
    const pickRes = await runAiOrder({
      job: "pick",
      lang: null,
      text: "driving licence renewal",
      options: ["driving_licence", "income_certificate"],
      rules: [],
      image: null,
      visitorId: "visitor-pick",
    });
    expect(pickRes.answeredBy).toBe("code");
    expect(pickRes.text).toBe("driving_licence");
    expect(pickRes.left).toBe(VISITOR_DAILY_LIMIT);
  });

  it("enforces visitor daily limit and throws visitor_limit", async () => {
    const runners = {
      gemma: async (r: AiRequest) => ({ text: `Ans: ${r.text}`, reading: null }),
    };

    for (let i = 0; i < VISITOR_DAILY_LIMIT; i++) {
      await runAiOrder(
        { ...baseWriteReq, text: `Question ${i}` },
        { runners }
      );
    }

    await expect(
      runAiOrder({ ...baseWriteReq, text: "Question 11" }, { runners })
    ).rejects.toMatchObject({ code: "visitor_limit" } satisfies Partial<AiError>);
  });

  it("throws ai_off when all models are disabled or fail", async () => {
    await expect(
      runAiOrder(baseWriteReq, {
        disabledModels: ["gemma", "flash_lite", "groq", "sarvam"],
      })
    ).rejects.toMatchObject({ code: "ai_off" } satisfies Partial<AiError>);
  });

  it("falls back to Sarvam when Gemma, Flash-Lite, and Groq fail", async () => {
    const res = await runAiOrder(
      { ...baseWriteReq, text: "Malayalam script question" },
      {
        disabledModels: ["gemma", "flash_lite", "groq"],
        runners: {
          sarvam: async () => ({ text: "Sarvam answer", reading: null }),
        },
      }
    );
    expect(res.answeredBy).toBe("sarvam");
    expect(res.text).toBe("Sarvam answer");
  });
});
