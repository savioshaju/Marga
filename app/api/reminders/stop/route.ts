import { NextResponse } from "next/server";
import { deleteReminders } from "@/lib/db";
import type { PaperCode } from "@/lib/rules/types";

export async function POST(request: Request) {
  let body: { stopCode?: string; paper?: PaperCode | null };
  try {
    body = (await request.json()) as {
      stopCode?: string;
      paper?: PaperCode | null;
    };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const stopCode = typeof body.stopCode === "string" ? body.stopCode.trim() : "";
  if (!stopCode) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const paper =
    body.paper === null || body.paper === undefined ? null : body.paper;

  try {
    const stopped = await deleteReminders(stopCode, paper);
    return NextResponse.json({ stopped });
  } catch {
    return NextResponse.json({ error: "not_saved" }, { status: 503 });
  }
}
