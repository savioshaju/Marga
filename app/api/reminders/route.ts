import { NextResponse } from "next/server";
import { todayInIndia } from "@/lib/planner/dates";
import {
  countUse,
  getDailyCount,
  insertReminderRows,
} from "@/lib/db";
import {
  buildReminderRows,
  makeStopCode,
  type ReminderRequest,
} from "@/lib/reminders";

const VISITOR_REMINDER_LIMIT = 5;
const SITE_REMINDER_LIMIT = 100;

export async function POST(request: Request) {
  let body: ReminderRequest & { visitorId?: string };
  try {
    body = (await request.json()) as ReminderRequest & { visitorId?: string };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const today = todayInIndia();
  const stopCode = makeStopCode();
  const built = buildReminderRows(body, today, stopCode);
  if (!Array.isArray(built)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (built.length === 0) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const visitorId =
    request.headers.get("x-visitor-id")?.trim() ||
    (typeof body.visitorId === "string" && body.visitorId.trim()) ||
    "anonymous";

  try {
    const [visitorCount, siteCount] = await Promise.all([
      getDailyCount(visitorId, "reminder", today),
      getDailyCount("all", "reminder", today),
    ]);
    if (siteCount >= SITE_REMINDER_LIMIT) {
      return NextResponse.json({ error: "daily_limit" }, { status: 429 });
    }
    // Allow extra demo saves only on the test day in India.
    const visitorLimit = today === "2026-12-27" ? 15 : VISITOR_REMINDER_LIMIT;
    if (visitorCount >= visitorLimit) {
      return NextResponse.json({ error: "visitor_limit" }, { status: 429 });
    }

    await insertReminderRows(built);
    await Promise.all([
      countUse(visitorId, "reminder", today),
      countUse("all", "reminder", today),
    ]);

    return NextResponse.json({ stopCode });
  } catch {
    return NextResponse.json({ error: "not_saved" }, { status: 503 });
  }
}
