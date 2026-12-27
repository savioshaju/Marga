import { NextResponse } from "next/server";
import { runAiOrder } from "@/lib/ai/server";
import { AiError, type AiRequest, type WhoAnswered } from "@/lib/ai/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as AiRequest & {
      disabledModels?: WhoAnswered[];
    };

    if (!body || !body.job || !body.visitorId) {
      return NextResponse.json(
        { error: "ai_off", message: "Missing job or visitorId" },
        { status: 400 }
      );
    }

    const answer = await runAiOrder(body, {
      disabledModels: body.disabledModels,
    });
    return NextResponse.json(answer);
  } catch (err) {
    if (err instanceof AiError) {
      const status =
        err.code === "visitor_limit" || err.code === "daily_limit"
          ? 429
          : err.code === "file_too_big" || err.code === "file_type"
          ? 400
          : 503;
      return NextResponse.json(
        { error: err.code, message: err.message },
        { status }
      );
    }
    return NextResponse.json(
      { error: "ai_off", message: "Unexpected error" },
      { status: 500 }
    );
  }
}
