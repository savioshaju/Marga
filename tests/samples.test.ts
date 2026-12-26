import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getSampleReading, SAMPLES } from "@/lib/documents/samples";
import { SAVED_AUDIO_CLIPS } from "@/lib/documents/audio";
import { checkDocument } from "@/lib/documents";

describe("12 Sample Documents (S6) and No-AI Mode (S8)", () => {
  it("has all 12 samples across at least 4 scripts", () => {
    expect(SAMPLES).toHaveLength(12);
    const langs = new Set(SAMPLES.map((s) => s.sample.docLang));
    expect(langs.size).toBeGreaterThanOrEqual(4); // en, ml, hi, ta
    for (const s of SAMPLES) {
      expect(s.reading.isSample).toBe(true);
      expect(s.lines[0]).toContain("SAMPLE");
    }
  });

  it("works in No-AI mode for licence renewal samples", () => {
    const r1 = getSampleReading("sample-01");
    expect(r1).not.toBeNull();
    expect(r1!.docType).toBe("old_licence");
    const chk1 = checkDocument("old_licence", r1!, { checkedFor: "2026-12-26" });
    expect(chk1.result).toBe("ready");

    const r2 = getSampleReading("sample-02");
    expect(r2).not.toBeNull();
    const chk2 = checkDocument("old_licence", r2!, { checkedFor: "2026-12-26" });
    expect(chk2.result).toBe("ready");
  });

  it("has raster JPG assets, paper.form_1a.jpg, and saved audio clips on disk", () => {
    for (const s of SAMPLES) {
      const jpgPath = join(process.cwd(), "public", "samples", `${s.sample.id}.jpg`);
      expect(existsSync(jpgPath)).toBe(true);
    }
    expect(
      existsSync(join(process.cwd(), "public", "samples", "paper.form_1a.jpg"))
    ).toBe(true);

    expect(SAVED_AUDIO_CLIPS.length).toBeGreaterThanOrEqual(4);
    for (const clip of SAVED_AUDIO_CLIPS) {
      const audioPath = join(process.cwd(), "public", clip.file.replace(/^\//, ""));
      expect(existsSync(audioPath)).toBe(true);
    }
  });
});
