import { neon } from "@neondatabase/serverless";
import { todayInIndia } from "../planner/dates";
import type { ReminderChannel, ReminderRowDraft } from "../reminders/index";
import type { RuleCheckResult, RuleCheckRow } from "../rules/watcher";
import type { PaperCode, RuleRef } from "../rules/types";

export interface SavedAnswerValue {
  text: string | null;
  reading: unknown | null;
  answeredBy: string;
  left: number;
}

export interface ReminderDbRow {
  id: number;
  stop_code: string;
  channel: ReminderChannel;
  contact: string;
  lang: string;
  paper: PaperCode;
  last_safe_day: string;
  send_on: string;
  sent_on: string | null;
}

type SqlClient = ReturnType<typeof neon>;

function getSql(): SqlClient | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return neon(url);
}

function asIsoDate(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

function mapReminderRow(row: Record<string, unknown>): ReminderDbRow {
  return {
    id: Number(row.id),
    stop_code: String(row.stop_code),
    channel: String(row.channel) as ReminderChannel,
    contact: String(row.contact),
    lang: String(row.lang),
    paper: String(row.paper) as PaperCode,
    last_safe_day: asIsoDate(row.last_safe_day),
    send_on: asIsoDate(row.send_on),
    sent_on: row.sent_on === null || row.sent_on === undefined ? null : asIsoDate(row.sent_on),
  };
}

// ---------------------------------------------------------------------------
// saved_answers (server-only, used by askAi)
// ---------------------------------------------------------------------------

export async function getSavedAnswer(
  key: string
): Promise<SavedAnswerValue | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    SELECT answer
    FROM saved_answers
    WHERE key = ${key}
    LIMIT 1
  `) as Array<{ answer: SavedAnswerValue }>;
  return rows.length > 0 ? rows[0].answer : null;
}

export async function saveAnswer(
  key: string,
  answer: SavedAnswerValue,
  madeOn: string = todayInIndia()
): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  await sql`
    INSERT INTO saved_answers (key, answer, made_on)
    VALUES (${key}, ${JSON.stringify(answer)}::jsonb, ${madeOn}::date)
    ON CONFLICT (key) DO UPDATE
      SET answer = EXCLUDED.answer,
          made_on = EXCLUDED.made_on
  `;
}

// ---------------------------------------------------------------------------
// daily_counts (server-only rate limiting)
// ---------------------------------------------------------------------------

export async function getDailyCount(
  visitorId: string,
  what: "ai" | "reminder",
  day: string = todayInIndia()
): Promise<number> {
  const sql = getSql();
  if (!sql) return 0;
  const rows = (await sql`
    SELECT count
    FROM daily_counts
    WHERE day = ${day}::date
      AND visitor_id = ${visitorId}
      AND what = ${what}
    LIMIT 1
  `) as Array<{ count: number }>;
  return rows.length > 0 ? Number(rows[0].count) : 0;
}

export async function countUse(
  visitorId: string,
  what: "ai" | "reminder",
  day: string = todayInIndia()
): Promise<number> {
  const sql = getSql();
  if (!sql) return 0;
  const rows = (await sql`
    INSERT INTO daily_counts (day, visitor_id, what, count)
    VALUES (${day}::date, ${visitorId}, ${what}, 1)
    ON CONFLICT (day, visitor_id, what) DO UPDATE
      SET count = daily_counts.count + 1
    RETURNING count
  `) as Array<{ count: number }>;
  return rows.length > 0 ? Number(rows[0].count) : 0;
}

// ---------------------------------------------------------------------------
// reminders
// ---------------------------------------------------------------------------

export async function insertReminderRows(rows: ReminderRowDraft[]): Promise<void> {
  const sql = getSql();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured");
  }
  for (const row of rows) {
    await sql`
      INSERT INTO reminders (
        stop_code,
        channel,
        contact,
        lang,
        paper,
        last_safe_day,
        send_on,
        sent_on
      )
      VALUES (
        ${row.stop_code},
        ${row.channel},
        ${row.contact},
        ${row.lang},
        ${row.paper},
        ${row.last_safe_day}::date,
        ${row.send_on}::date,
        NULL
      )
    `;
  }
}

export async function getPendingRemindersByStopCode(
  stopCode: string
): Promise<ReminderDbRow[]> {
  const sql = getSql();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured");
  }
  const rows = (await sql`
    SELECT id, stop_code, channel, contact, lang, paper, last_safe_day, send_on, sent_on
    FROM reminders
    WHERE stop_code = ${stopCode}
      AND sent_on IS NULL
    ORDER BY send_on ASC, id ASC
  `) as Array<Record<string, unknown>>;
  return rows.map(mapReminderRow);
}

export async function getDueReminders(today: string): Promise<ReminderDbRow[]> {
  const sql = getSql();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured");
  }
  const rows = (await sql`
    SELECT id, stop_code, channel, contact, lang, paper, last_safe_day, send_on, sent_on
    FROM reminders
    WHERE send_on <= ${today}::date
      AND last_safe_day >= ${today}::date
      AND sent_on IS NULL
    ORDER BY send_on ASC, id ASC
  `) as Array<Record<string, unknown>>;
  return rows.map(mapReminderRow);
}

export async function markRemindersSent(
  ids: number[],
  sentOn: string
): Promise<void> {
  if (ids.length === 0) return;
  const sql = getSql();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured");
  }
  for (const id of ids) {
    await sql`
      UPDATE reminders
      SET sent_on = ${sentOn}::date
      WHERE id = ${id}
    `;
  }
}

export async function deleteReminders(
  stopCode: string,
  paper: PaperCode | null
): Promise<number> {
  const sql = getSql();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured");
  }
  const rows = (
    paper === null
      ? await sql`
          DELETE FROM reminders
          WHERE stop_code = ${stopCode}
          RETURNING id
        `
      : await sql`
          DELETE FROM reminders
          WHERE stop_code = ${stopCode}
            AND paper = ${paper}
          RETURNING id
        `
  ) as Array<{ id: number }>;
  return rows.length;
}

/**
 * Deletes every row of any `stop_code` that has nothing left to send.
 * A reminder whose `last_safe_day` has passed counts as nothing left to send.
 * Matches HLT-AG-27_schema.md section 9.
 */
export async function cleanupFinishedReminders(today: string): Promise<number> {
  const sql = getSql();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured");
  }
  const rows = (await sql`
    DELETE FROM reminders r
    WHERE NOT EXISTS (
      SELECT 1
      FROM reminders pending
      WHERE pending.stop_code = r.stop_code
        AND pending.sent_on IS NULL
        AND pending.last_safe_day >= ${today}::date
    )
    RETURNING r.id
  `) as Array<{ id: number }>;
  return rows.length;
}

// ---------------------------------------------------------------------------
// rule_checks
// ---------------------------------------------------------------------------

export async function saveRuleCheck(row: RuleCheckRow): Promise<void> {
  const sql = getSql();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured");
  }
  await sql`
    INSERT INTO rule_checks (rule, checked_on, result, new_line)
    VALUES (${row.rule}, ${row.checked_on}::date, ${row.result}, ${row.new_line})
    ON CONFLICT (rule, checked_on) DO UPDATE
      SET result = EXCLUDED.result,
          new_line = EXCLUDED.new_line
  `;
}

export async function getRuleChecks(): Promise<RuleCheckRow[]> {
  const sql = getSql();
  if (!sql) return [];
  const rows = (await sql`
    SELECT rule, checked_on, result, new_line
    FROM rule_checks
    ORDER BY checked_on DESC
  `) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    rule: String(row.rule) as RuleRef,
    checked_on: asIsoDate(row.checked_on),
    result: String(row.result) as RuleCheckResult,
    new_line:
      row.new_line === null || row.new_line === undefined
        ? null
        : String(row.new_line),
  }));
}
