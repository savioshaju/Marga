import nodemailer from "nodemailer";
import type { AnswerLanguage, PhoneChannel, ReminderRequest } from "./types";
import type { PaperCode } from "../rules/types";

export type ReminderChannel = "email" | PhoneChannel;

export interface ReminderRowDraft {
  stop_code: string;
  channel: ReminderChannel;
  contact: string;
  lang: AnswerLanguage;
  paper: PaperCode;
  last_safe_day: string;
  send_on: string;
  sent_on: null;
}

export interface ValidateReminderResult {
  ok: true;
  channels: Array<{ channel: ReminderChannel; contact: string }>;
}

const PAPERS: PaperCode[] = ["income_certificate", "ration_card", "old_licence", "form_2", "form_1", "form_1a", "photo", "fee"];
const LANGUAGES: AnswerLanguage[] = ["en", "hi", "ta", "te", "kn", "ml", "bn", "mr", "gu", "pa", "or"];
const MOST_ITEMS = 20;

export interface ValidateReminderError {
  ok: false;
  error: "bad_request";
}

function addDaysUtc(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Generates a random stop code (safe for Node 22 and modern browsers).
 */
export function makeStopCode(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  }
  return Math.random().toString(36).slice(2, 18);
}

/**
 * Validates a `ReminderRequest` per HLT-AG-27_schema.md section 5 & 9.
 * Never allows saving unless `agreed === true`.
 */
export function validateReminderRequest(
  req: ReminderRequest
): ValidateReminderResult | ValidateReminderError {
  if (!req || req.agreed !== true) {
    return { ok: false, error: "bad_request" };
  }
  if (!Array.isArray(req.items) || req.items.length === 0 || req.items.length > MOST_ITEMS) {
    return { ok: false, error: "bad_request" };
  }
  for (const item of req.items) {
    if (!PAPERS.includes(item.paper) || !isIsoDate(item.lastSafeDay)) {
      return { ok: false, error: "bad_request" };
    }
  }
  if (!LANGUAGES.includes(req.lang)) {
    return { ok: false, error: "bad_request" };
  }

  const channels: Array<{ channel: ReminderChannel; contact: string }> = [];

  if (req.email !== null) {
    const email = req.email.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: "bad_request" };
    }
    channels.push({ channel: "email", contact: email });
  }

  if (req.phone !== null) {
    const phone = req.phone.trim();
    if (!/^\+\d{8,15}$/.test(phone)) {
      return { ok: false, error: "bad_request" };
    }
    if (req.phoneBy !== "sms" && req.phoneBy !== "whatsapp") {
      return { ok: false, error: "bad_request" };
    }
    channels.push({ channel: req.phoneBy, contact: phone });
  }

  if (channels.length === 0) {
    return { ok: false, error: "bad_request" };
  }

  return { ok: true, channels };
}

/**
 * Builds `reminders` table rows: two rows per paper per channel
 * (2 days before `lastSafeDay` and on `lastSafeDay`), skipping days before `today`.
 * Matches HLT-AG-27_schema.md sections 6 and 9.
 */
export function buildReminderRows(
  req: ReminderRequest,
  today: string,
  stopCode: string = makeStopCode()
): ReminderRowDraft[] | { error: "bad_request" } {
  const checked = validateReminderRequest(req);
  if (!checked.ok) {
    return { error: checked.error };
  }

  const rows: ReminderRowDraft[] = [];

  for (const item of req.items) {
    // Do not schedule reminders for deadlines that have already passed
    if (item.lastSafeDay < today) continue;

    const sendDates = [addDaysUtc(item.lastSafeDay, -2), item.lastSafeDay].filter(
      (d) => d >= today
    );

    for (const ch of checked.channels) {
      for (const sendOn of sendDates) {
        rows.push({
          stop_code: stopCode,
          channel: ch.channel,
          contact: ch.contact,
          lang: req.lang,
          paper: item.paper,
          last_safe_day: item.lastSafeDay,
          send_on: sendOn,
          sent_on: null,
        });
      }
    }
  }

  return rows;
}

/**
 * Fills placeholders in a language-file reminder template.
 * Always builds a `/reminders?stopCode=...` link (user must tap Stop manually).
 */
export function formatReminderMessage(
  template: string,
  values: {
    paperName: string;
    lastSafeDay: string;
    officialLink: string;
    baseUrl: string;
    stopCode: string;
  }
): string {
  const cleanBase = values.baseUrl.replace(/\/+$/, "");
  const stopLink = `${cleanBase}/reminders?stopCode=${encodeURIComponent(
    values.stopCode
  )}`;

  return template
    .replaceAll("{paper}", values.paperName)
    .replaceAll("{date}", values.lastSafeDay)
    .replaceAll("{link}", values.officialLink)
    .replaceAll("{stop_link}", stopLink);
}

/**
 * Sends a single email through SendGrid's v3 HTTP API (zero extra packages).
 * Reads `SENDGRID_API_KEY` and `SENDGRID_FROM` from `process.env`.
 */
export async function sendEmailViaSendGrid(
  params: { to: string; subject: string; text: string },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true } | { ok: false; error: "not_saved" }> {
  const apiKey = process.env.SENDGRID_API_KEY;
  const from = process.env.SENDGRID_FROM;
  if (!apiKey || !from) {
    return { ok: false, error: "not_saved" };
  }

  try {
    const res = await fetchImpl("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: params.to }] }],
        from: { email: from },
        subject: params.subject,
        content: [{ type: "text/plain", value: params.text }],
      }),
    });
    return res.ok ? { ok: true } : { ok: false, error: "not_saved" };
  } catch {
    return { ok: false, error: "not_saved" };
  }
}

/**
 * Sends a single email via Gmail SMTP using `nodemailer` and a 16-letter App Password.
 * Strips spaces from `GMAIL_APP_PASSWORD` automatically.
 */
export async function sendEmailViaGmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: true } | { ok: false; error: "not_saved" }> {
  const user = process.env.GMAIL_USER?.trim();
  const rawPass = process.env.GMAIL_APP_PASSWORD;
  const pass = rawPass ? rawPass.replace(/\s+/g, "") : "";
  if (!user || !pass) {
    return { ok: false, error: "not_saved" };
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: `Marga <${user}>`,
      to: params.to,
      subject: params.subject,
      text: params.text,
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "not_saved" };
  }
}

/**
 * Sends a reminder email using Gmail SMTP if configured, otherwise SendGrid.
 */
export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: true } | { ok: false; error: "not_saved" }> {
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    return sendEmailViaGmail(params);
  }
  return sendEmailViaSendGrid(params);
}

/**
 * Sends an SMS or WhatsApp message through Twilio's REST API (zero extra packages).
 * Reads `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, and optional
 * `TWILIO_WHATSAPP_FROM` (e.g. `whatsapp:+14155238886` for the Twilio WhatsApp Sandbox).
 */
export async function sendMessageViaTwilio(
  params: { to: string; channel: PhoneChannel; body: string; template?: string[]; test?: boolean },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; delivered: boolean } | { ok: false; error: "not_saved"; code?: number }> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const fromRaw =
    params.channel === "whatsapp"
      ? process.env.TWILIO_WHATSAPP_FROM || process.env.TWILIO_FROM
      : process.env.TWILIO_FROM;
  if (!sid || !token || !fromRaw) {
    return { ok: false, error: "not_saved" };
  }

  const formatAddr = (num: string, ch: PhoneChannel) => {
    const stripped = num.replace(/^whatsapp:/i, "");
    return ch === "whatsapp" ? `whatsapp:${stripped}` : stripped;
  };

  const form = new URLSearchParams({
    From: formatAddr(fromRaw, params.channel),
    To: formatAddr(params.to, params.channel),
    Body: params.body,
  });

  const content = params.channel === "whatsapp" && process.env.TWILIO_WHATSAPP_CONTENT_SID?.trim();
  if (content && params.template) {
    form.delete("Body");
    form.set("ContentSid", content);
    form.set("ContentVariables", JSON.stringify(Object.fromEntries(
      params.template.map((value, i) => [String(i + 1), value])
    )));
  }
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");

  try {
    const res = await fetchImpl(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
        sid
      )}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      }
    );
    const data = await res.json();
    if (!res.ok || !/^(SM|MM)[0-9a-f]{32}$/i.test(data.sid ?? "")) {
      return { ok: false, error: "not_saved", code: data.code };
    }
    let message = data;
    // Check for early rejections. Keep scheduled batches bounded.
    for (let attempt = 0; ; attempt++) {
      if (["failed", "undelivered", "canceled"].includes(message.status)) {
        return { ok: false, error: "not_saved", code: message.error_code };
      }
      if (["delivered", "read"].includes(message.status)) return { ok: true, delivered: true };
      if (attempt >= (params.test ? 3 : params.channel === "whatsapp" ? 1 : 0)) break;
      await new Promise(resolve => setTimeout(resolve, params.test ? 1200 : 500));
      try {
        const check = await fetchImpl(
          "https://api.twilio.com/2010-04-01/Accounts/" + encodeURIComponent(sid) + "/Messages/" + data.sid + ".json",
          { headers: { Authorization: "Basic " + auth }, cache: "no-store", signal: AbortSignal.timeout(2500) }
        );
        if (!check.ok) break;
        message = await check.json();
      } catch { break; }
    }
    return { ok: true, delivered: false };
  } catch {
    return { ok: false, error: "not_saved" };
  }
}

export * from "./types";
