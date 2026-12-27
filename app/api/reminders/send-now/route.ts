import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { todayInIndia } from "@/lib/planner/dates";
import {
  countUse,
  getPendingRemindersByStopCode,
} from "@/lib/db";
import { dispatchReminderRow } from "@/lib/reminders/dispatch";

export async function POST(request: Request) {
  let body: { stopCode?: string };
  try {
    body = (await request.json()) as { stopCode?: string };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const stopCode = typeof body.stopCode === "string" ? body.stopCode.trim() : "";
  if (!stopCode) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const today = todayInIndia();
  const origin = new URL(request.url).origin;

  try {
    const pending = await getPendingRemindersByStopCode(stopCode);
    if (!pending.length) return NextResponse.json({ error: "no_pending" }, { status: 404 });
    // One sample per channel. Do not consume real scheduled reminders.
    const testId = createHash("sha256").update("test:" + stopCode).digest("hex");
    if (await countUse(testId, "reminder", today) > 3) {
      return NextResponse.json({ error: "test_limit" }, { status: 429 });
    }
    const samples = pending.filter((row, i) => pending.findIndex(r => r.channel === row.channel) === i);
    const results = await Promise.all(samples.map(async row => {
      const outcome = await dispatchReminderRow(row, origin, true);
      return { channel: row.channel, status: outcome.ok ? (outcome.delivered ? "delivered" : "accepted") : "failed",
        code: outcome.ok ? undefined : outcome.code };
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "not_saved" }, { status: 503 });
  }
}
