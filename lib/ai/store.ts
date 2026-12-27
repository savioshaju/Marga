import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { AiAnswer, AiRequest } from "./types";

const SITE_DAILY_LIMIT = 1000;
// One visitor has no smaller limit of their own: only the site's total for the day holds.
const VISITOR_DAILY_LIMIT = SITE_DAILY_LIMIT;

// In-memory fallback when DATABASE_URL is not configured (local dev / unit tests)
const memSavedAnswers = new Map<string, AiAnswer>();
const memDailyCounts = new Map<string, number>();

function todayInIndia(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function buildAnswerKey(req: AiRequest): string {
  const payload = JSON.stringify({
    job: req.job,
    lang: req.lang,
    text: req.text ?? "",
    options: req.options,
    rules: req.rules,
    imageHash: req.image
      ? createHash("sha256").update(req.image).digest("hex").slice(0, 16)
      : null,
  });
  return createHash("sha256").update(payload).digest("hex");
}

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return neon(url);
}

export async function getSavedAnswer(key: string): Promise<AiAnswer | null> {
  const sql = getSql();
  if (!sql) {
    return memSavedAnswers.get(key) ?? null;
  }
  try {
    const rows = await sql`
      SELECT answer FROM saved_answers WHERE key = ${key} LIMIT 1
    `;
    if (rows.length > 0 && rows[0].answer) {
      return rows[0].answer as AiAnswer;
    }
    return null;
  } catch {
    return memSavedAnswers.get(key) ?? null;
  }
}

export async function saveAnswer(key: string, answer: AiAnswer): Promise<void> {
  memSavedAnswers.set(key, answer);
  const sql = getSql();
  if (!sql) return;
  const today = todayInIndia();
  try {
    await sql`
      INSERT INTO saved_answers (key, answer, made_on)
      VALUES (${key}, ${JSON.stringify(answer)}::jsonb, ${today}::date)
      ON CONFLICT (key) DO UPDATE
      SET answer = EXCLUDED.answer, made_on = EXCLUDED.made_on
    `;
  } catch {
    // Non-fatal: in-memory cache still holds it for this instance
  }
}

export async function getCounts(visitorId: string): Promise<{
  visitorUsed: number;
  siteUsed: number;
  visitorLeft: number;
}> {
  const today = todayInIndia();
  const visitorKey = `${today}:visitor:${visitorId}`;
  const siteKey = `${today}:site:total`;

  const sql = getSql();
  if (!sql) {
    const visitorUsed = memDailyCounts.get(visitorKey) ?? 0;
    const siteUsed = memDailyCounts.get(siteKey) ?? 0;
    return {
      visitorUsed,
      siteUsed,
      visitorLeft: Math.max(0, VISITOR_DAILY_LIMIT - visitorUsed),
    };
  }

  try {
    const vRows = await sql`
      SELECT count FROM daily_counts
      WHERE day = ${today}::date AND visitor_id = ${visitorId} AND what = 'ai'
      LIMIT 1
    `;
    const sRows = await sql`
      SELECT COALESCE(SUM(count), 0)::int AS total FROM daily_counts
      WHERE day = ${today}::date AND what = 'ai'
    `;
    const visitorUsed = vRows.length > 0 ? Number(vRows[0].count) : 0;
    const siteUsed = sRows.length > 0 ? Number(sRows[0].total) : 0;
    return {
      visitorUsed,
      siteUsed,
      visitorLeft: Math.max(0, VISITOR_DAILY_LIMIT - visitorUsed),
    };
  } catch {
    const visitorUsed = memDailyCounts.get(visitorKey) ?? 0;
    const siteUsed = memDailyCounts.get(siteKey) ?? 0;
    return {
      visitorUsed,
      siteUsed,
      visitorLeft: Math.max(0, VISITOR_DAILY_LIMIT - visitorUsed),
    };
  }
}

export async function incrementAiCount(visitorId: string): Promise<number> {
  const today = todayInIndia();
  const visitorKey = `${today}:visitor:${visitorId}`;
  const siteKey = `${today}:site:total`;

  const nextVisitor = (memDailyCounts.get(visitorKey) ?? 0) + 1;
  memDailyCounts.set(visitorKey, nextVisitor);
  memDailyCounts.set(siteKey, (memDailyCounts.get(siteKey) ?? 0) + 1);

  const sql = getSql();
  if (!sql) {
    return Math.max(0, VISITOR_DAILY_LIMIT - nextVisitor);
  }

  try {
    const rows = await sql`
      INSERT INTO daily_counts (day, visitor_id, what, count)
      VALUES (${today}::date, ${visitorId}, 'ai', 1)
      ON CONFLICT (day, visitor_id, what) DO UPDATE
      SET count = daily_counts.count + 1
      RETURNING count
    `;
    const used = rows.length > 0 ? Number(rows[0].count) : nextVisitor;
    return Math.max(0, VISITOR_DAILY_LIMIT - used);
  } catch {
    return Math.max(0, VISITOR_DAILY_LIMIT - nextVisitor);
  }
}

export function resetMemoryStoreForTests(): void {
  memSavedAnswers.clear();
  memDailyCounts.clear();
}

export { VISITOR_DAILY_LIMIT, SITE_DAILY_LIMIT };
