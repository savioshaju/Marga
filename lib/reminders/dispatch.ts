import { dayInWords } from "../../components/words/dayInWords";
import { fetchLanguage, textFrom, type TextKey } from "../../components/words/files";
import type { Lang } from "../../components/words/languages";
import { SAMPLE_RULES } from "../rules/sample-rules";
import type { ReminderDbRow } from "../db/index";
import {
  formatReminderMessage,
  sendEmail,
  sendMessageViaTwilio,
} from "./index";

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
  return `${cleanBase}/ask`;
}

/**
 * Formats and sends one reminder row via Gmail/SendGrid (email) or Twilio (sms/whatsapp).
 * Returns `{ ok: true, text }` or `{ ok: false, error: "not_saved" }`.
 */
export async function dispatchReminderRow(
  row: ReminderDbRow,
  baseUrl: string,
  test = false
): Promise<{ ok: true; text: string; delivered?: boolean } | { ok: false; error: "not_saved"; code?: number }> {
  // A language that does not load still gets its reminder, in English.
  const words = await fetchLanguage(row.lang as Lang).catch(() => fetchLanguage("en"));
  const say = (key: TextKey, values: Record<string, string> = {}) => textFrom(words, key, values);
  const paperName = say(`paper.${row.paper}` as TextKey);
  const date = dayInWords(row.last_safe_day, say("date.months"));
  const officialLink = findOfficialLink(row.paper, baseUrl);
  const subject = say("reminder.subject", { paper: paperName, date });
  const text = formatReminderMessage(say("reminder.body"), {
    paperName,
    lastSafeDay: date,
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
    test,
    template: [paperName, date, officialLink, baseUrl + "/reminders?stopCode=" + encodeURIComponent(row.stop_code)],
  });
  return sent.ok ? { ok: true, text, delivered: sent.delivered } : sent;
}
