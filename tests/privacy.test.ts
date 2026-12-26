import { describe, expect, it } from "vitest";
import { hidePrivate } from "@/lib/privacy";

describe("hidePrivate (S3 Privacy Shield)", () => {
  it("masks 12-digit Aadhaar numbers with or without spaces/hyphens", () => {
    const res1 = hidePrivate("My Aadhaar is 1234 5678 9012.");
    expect(res1.text).toBe("My Aadhaar is [AADHAAR].");
    expect(res1.hidden).toContain("aadhaar");

    const res2 = hidePrivate("UID: 9876-5432-1098 and 111122223333");
    expect(res2.text).toBe("UID: [AADHAAR] and [AADHAAR]");
    expect(res2.hidden).toEqual(["aadhaar"]);
  });

  it("masks OTPs in English and Hindi-transliterated text", () => {
    const res1 = hidePrivate("Mera OTP 482910 hai");
    expect(res1.text).toBe("Mera OTP [OTP] hai");
    expect(res1.hidden).toContain("otp");

    const res2 = hidePrivate("Verification code: 1234");
    expect(res2.text).toBe("Verification code: [OTP]");
    expect(res2.hidden).toContain("otp");
  });

  it("masks passwords and PINs", () => {
    const res = hidePrivate("My password is Secret@123 and pin: 9988");
    expect(res.text).toBe("My password is [PASSWORD] and pin: [PASSWORD]");
    expect(res.hidden).toContain("password");
  });

  it("leaves normal dates and amounts untouched", () => {
    const res = hidePrivate("Expiry 27/08/2026, fee is Rs 200.");
    expect(res.text).toBe("Expiry 27/08/2026, fee is Rs 200.");
    expect(res.hidden).toEqual([]);
  });
});
