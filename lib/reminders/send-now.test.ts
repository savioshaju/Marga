import { expect, it, vi } from "vitest";
import { POST } from "../../app/api/reminders/send-now/route";

const mocks = vi.hoisted(() => ({
  send: vi.fn(async ({ channel }: { channel: string }) =>
    channel === "email" ? { ok: true } : { ok: false, code: 63016 }),
  count: vi.fn(async () => 1),
}));
vi.mock("@/lib/db", () => ({
  countUse: mocks.count,
  getPendingRemindersByStopCode: async () => [
    { channel: "email", paper: "fee" }, { channel: "email", paper: "photo" },
    { channel: "whatsapp", paper: "fee" }, { channel: "whatsapp", paper: "photo" },
  ],
}));
vi.mock("@/lib/reminders/dispatch", () => ({ dispatchReminderRow: mocks.send }));

const request = () => new Request("https://example.org/api/reminders/send-now", {
  method: "POST", body: JSON.stringify({stopCode:"test-plan"}),
});

it("tests one paper per channel without marking the scheduled rows sent", async () => {
  const response = await POST(request());
  expect(await response.json()).toEqual({ results: [
    { channel: "email", status: "accepted" },
    { channel: "whatsapp", status: "failed", code: 63016 },
  ] });
  expect(mocks.send).toHaveBeenCalledTimes(2);
});

it("limits repeated test sends", async () => {
  mocks.send.mockClear();
  mocks.count.mockResolvedValueOnce(4);
  expect((await POST(request())).status).toBe(429);
  expect(mocks.send).not.toHaveBeenCalled();
});
