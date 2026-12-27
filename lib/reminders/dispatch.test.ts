// The reminder as it leaves Marga. The mail and message services are stand-ins, so nothing is really sent.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReminderDbRow } from "../db/index";
import { dispatchReminderRow } from "./dispatch";
import { buildReminderRows } from "./index";
import type { ReminderRequest } from "./types";

const row: ReminderDbRow = {
  id: 1,
  stop_code: "stop-abc",
  channel: "email",
  contact: "person@example.com",
  lang: "en",
  paper: "old_licence",
  last_safe_day: "2027-02-03",
  send_on: "2027-02-01",
  sent_on: null,
};

const request: ReminderRequest = {
  lang: "en",
  email: "person@example.com",
  phone: null,
  phoneBy: null,
  agreed: true,
  items: [{ paper: "old_licence", lastSafeDay: "2027-02-03" }],
};

let sent: string[] = [];

beforeEach(() => {
  sent = [];
  vi.stubEnv("GMAIL_USER", "");
  vi.stubEnv("GMAIL_APP_PASSWORD", "");
  vi.stubEnv("SENDGRID_API_KEY", "test-key");
  vi.stubEnv("SENDGRID_FROM", "marga@example.com");
  vi.stubEnv("TWILIO_ACCOUNT_SID", "test-sid");
  vi.stubEnv("TWILIO_AUTH_TOKEN", "test-token");
  vi.stubEnv("TWILIO_FROM", "+10000000000");
  vi.stubGlobal("fetch", async (_address: string, options: { body: string }) => {
    sent.push(String(options.body));
    return new Response(JSON.stringify({ sid: "SM00000000000000000000000000000000", status: "delivered" }), { status: 200 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("sending a reminder", () => {
  it("emails the paper, the day in words and the stop link", async () => {
    const outcome = await dispatchReminderRow(row, "https://marga.example");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.text).toContain("Old driving licence");
    expect(outcome.text).toContain("3 February 2027");
    expect(outcome.text).toContain("https://marga.example/reminders?stopCode=stop-abc");
    expect(outcome.text).not.toMatch(/\{\w+\}/);
    expect(sent).toHaveLength(1);
  });

  it("writes in the person's language", async () => {
    const outcome = await dispatchReminderRow({ ...row, lang: "ml" }, "https://marga.example");
    expect(outcome.ok && outcome.text).toMatch(/[\u0D00-\u0D7F]/);
  });

  it("sends by WhatsApp to a phone", async () => {
    const outcome = await dispatchReminderRow({ ...row, channel: "whatsapp", contact: "+919999999999" }, "https://marga.example");
    expect(outcome.ok).toBe(true);
    expect(new URLSearchParams(sent[0]).get("To")).toBe("whatsapp:+919999999999");
  });

  it("says it was not sent when no mail service is set up", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "");
    expect((await dispatchReminderRow(row, "https://marga.example")).ok).toBe(false);
  });
});

describe("asking for a reminder", () => {
  it("plans two messages for each paper and way of sending", () => {
    const rows = buildReminderRows(request, "2027-01-01", "code");
    expect(Array.isArray(rows) && rows.map((r) => r.send_on)).toEqual(["2027-02-01", "2027-02-03"]);
  });

  it.each([
    ["a paper we do not know", { items: [{ paper: "Win a prize at this link", lastSafeDay: "2027-02-03" }] }],
    ["a language we do not have", { lang: "xx" }],
    ["too many papers", { items: Array.from({ length: 21 }, () => request.items[0]) }],
    ["no agreement", { agreed: false }],
  ])("refuses %s", (_why, change) => {
    expect(buildReminderRows({ ...request, ...change } as ReminderRequest, "2027-01-01")).toEqual({ error: "bad_request" });
  });
});
