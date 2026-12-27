import { NextResponse } from "next/server";
import { todayInIndia } from "@/lib/planner/dates";
import {
  cleanupFinishedReminders,
  getDueReminders,
  markRemindersSent,
  saveRuleCheck,
} from "@/lib/db";
import { SAMPLE_RULES } from "@/lib/rules/sample-rules";
import { checkRuleUrl } from "@/lib/rules/watcher";
import { dispatchReminderRow } from "@/lib/reminders/dispatch";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") ?? "";

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "bad_request" }, { status: 401 });
  }

  const today = todayInIndia();
  const origin = new URL(request.url).origin;

  let checked = 0;
  let sent = 0;

  try {
    // 1. Send all due reminders
    const dueRows = await getDueReminders(today);
    const sentIds: number[] = [];
    for (const row of dueRows) {
      const outcome = await dispatchReminderRow(row, origin);
      if (outcome.ok) {
        sentIds.push(row.id);
      }
    }

    if (sentIds.length > 0) {
      await markRemindersSent(sentIds, today);
      sent = sentIds.length;
    }

    // 2. Delete rows for stop codes with nothing left to send
    await cleanupFinishedReminders(today);

    // 3. Run rule watcher on all non-proposed rules
    const activeRules = SAMPLE_RULES.filter((r) => r.status !== "proposed");
    for (const rule of activeRules) {
      const row = await checkRuleUrl(rule, today, { baseUrl: origin });
      if (row) {
        await saveRuleCheck(row);
        checked += 1;
      }
    }

    return NextResponse.json({ checked, sent });
  } catch {
    return NextResponse.json({ error: "not_saved" }, { status: 503 });
  }
}
