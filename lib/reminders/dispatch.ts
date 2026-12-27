import { SAMPLE_RULES } from "../rules/sample-rules";
import type { ReminderDbRow } from "../db/index";
import {
  formatReminderMessage,
  sendEmail,
  sendMessageViaTwilio,
} from "./index";

const DEFAULT_SUBJECT = "Marga reminder: {paper} — apply by {date}";
const DEFAULT_BODY =
  "Your last safe day to apply for {paper} is {date}. Official page: {link}\n\nTo stop reminders: {stop_link}\n\nMarga never asks for your OTP, password, or payment.";

const PAPER_LABELS: Record<string, string> = {
  income_certificate: "Income certificate",
  ration_card: "Ration card",
  old_licence: "Old driving licence",
  form_2: "Form 2",
  form_1: "Form 1",
  form_1a: "Form 1A (medical certificate)",
  photo: "Photo",
  fee: "Fee",
};

function findOfficialLink(paper: string, baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const whereRule = SAMPLE_RULES.find(
    (r) =>
      r.status === "in_force" &&
      r.kind === "where_to_get" &&
      "paper" in r.value &&
      r.value.paper === paper
  );
  if (whereRule && "link" in whereRule.value) {
    const link = whereRule.value.link;
    if (/^https?:\/\//i.test(link)) return link;
    return `${cleanBase}${link.startsWith("/") ? "" : "/"}${link}`;
  }
  return `${cleanBase}/sample-authority`;
}

/**
 * Formats and sends one reminder row via Gmail/SendGrid (email) or Twilio (sms/whatsapp).
 * Returns `{ ok: true, text }` or `{ ok: false, error: "not_saved" }`.
 */
export async function dispatchReminderRow(
  row: ReminderDbRow,
  baseUrl: string
): Promise<{ ok: true; text: string } | { ok: false; error: "not_saved" }> {
  const paperName = PAPER_LABELS[row.paper] ?? row.paper;
  const officialLink = findOfficialLink(row.paper, baseUrl);
  const subject = DEFAULT_SUBJECT.replaceAll("{paper}", paperName).replaceAll(
    "{date}",
    row.last_safe_day
  );
  const text = formatReminderMessage(DEFAULT_BODY, {
    paperName,
    lastSafeDay: row.last_safe_day,
    officialLink,
    baseUrl,
    stopCode: row.stop_code,
  });

  if (row.channel === "email") {
    const sent = await sendEmail({ to: row.contact, subject, text });
    return sent.ok ? { ok: true, text } : sent;
  }

  const sent = await sendMessageViaTwilio({
    to: row.contact,
    channel: row.channel,
    body: text,
  });
  return sent.ok ? { ok: true, text } : sent;
}
