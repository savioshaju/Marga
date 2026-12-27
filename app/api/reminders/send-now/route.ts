import { NextResponse } from "next/server";
import { todayInIndia } from "@/lib/planner/dates";
import {
  cleanupFinishedReminders,
  getPendingRemindersByStopCode,
  markRemindersSent,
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
    // The earliest message of each paper on each channel.
    const rows = [...new Map(pending.map((row) => [`${row.channel} ${row.paper}`, row] as const).reverse()).values()];
    const sentIds: number[] = [];

    for (const row of rows) {
      const outcome = await dispatchReminderRow(row, origin);
      if (outcome.ok) {
        sentIds.push(row.id);
      }
    }

    if (sentIds.length > 0) {
      await markRemindersSent(sentIds, today);
      await cleanupFinishedReminders(today);
    }

    if (rows.length > 0 && sentIds.length === 0) {
      return NextResponse.json({ error: "not_saved" }, { status: 502 });
    }

    return NextResponse.json({ sent: sentIds.length });
  } catch {
    return NextResponse.json({ error: "not_saved" }, { status: 503 });
  }
}
