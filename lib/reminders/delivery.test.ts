import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendMessageViaTwilio } from "./index";
import { describeDelivery } from "./results";
import { fetchLanguage, textFrom } from "../../components/words/files";

const input = { to: "+15550100001", channel: "whatsapp", body: "Test" } as const;
const sid = "SM" + "a".repeat(32);

beforeEach(() => {
  vi.stubEnv("TWILIO_ACCOUNT_SID", "ACtest");
  vi.stubEnv("TWILIO_AUTH_TOKEN", "test");
  vi.stubEnv("TWILIO_WHATSAPP_FROM", "+15550100002");
  vi.stubEnv("TWILIO_WHATSAPP_CONTENT_SID", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("distinguishes provider acceptance from delivery", async () => {
  const send = async () => Response.json({ sid, status: "queued" });
  expect(await sendMessageViaTwilio(input, send)).toEqual({ ok: true, delivered: false });
});

it.each(["delivered", "undelivered"])("checks a queued test that becomes %s", async status => {
  vi.useFakeTimers();
  const send = vi.fn().mockResolvedValueOnce(Response.json({ sid, status: "queued" }))
    .mockResolvedValueOnce(Response.json({ sid, status, error_code: 63016 }));
  const pending = sendMessageViaTwilio({ ...input, test: true }, send);
  await vi.advanceTimersByTimeAsync(1500);
  expect(await pending).toEqual(status === "delivered" ? { ok: true, delivered: true }
    : { ok: false, error: "not_saved", code: 63016 });
  expect(send).toHaveBeenCalledTimes(2);
});

it("reports sandbox failures independently of email", async () => {
  const result = await sendMessageViaTwilio(input, async () => Response.json({ code: 63015 }, { status: 400 }));
  expect(result).toMatchObject({ ok: false, code: 63015 });
  expect(describeDelivery([{channel:"email",status:"accepted"}, {channel:"whatsapp",status:"failed",code:63015}]))
    .toMatch(/Email accepted.*WhatsApp failed.*sandbox/);
});

it("uses approved template variables instead of a free-form body", async () => {
  vi.stubEnv("TWILIO_WHATSAPP_CONTENT_SID", "HXsample");
  const send = vi.fn().mockResolvedValue(Response.json({ sid, status: "queued" }));
  await sendMessageViaTwilio({ ...input, template: ["paper", "date", "link", "stop"] }, send);
  const form = new URLSearchParams(send.mock.calls[0][1].body);
  expect(form.get("ContentSid")).toBe("HXsample");
  expect(form.has("Body")).toBe(false);
  expect(JSON.parse(form.get("ContentVariables")!)).toEqual({1:"paper",2:"date",3:"link",4:"stop"});
});

it("loads Odia calendar and reminder labels", async () => {
  const file = await fetchLanguage("or");
  expect(textFrom(file, "date.months").split("|")).toHaveLength(12);
  expect(textFrom(file, "reminder.subject", { paper: "Form 2", date: "2027" })).toContain("Form 2");
});
