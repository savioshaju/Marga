import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { checkDocument, shrinkFile } from "@/lib/documents";
import type { Reading } from "@/lib/reading/types";

const baseIncomeReading: Reading = {
  docType: "income_certificate",
  docLang: "ml",
  pages: 1,
  readable: true,
  readBy: "saved",
  noticeId: null,
  details: [
    { name: "holder_name", value: "അനിൽ കുമാർ", original: "അനിൽ കുമാർ", lang: "ml", sure: "high", confirmed: true },
    { name: "issue_date", value: "2025-12-01", original: "01/12/2025", lang: "ml", sure: "high", confirmed: true },
    { name: "expiry_date", value: null, original: null, lang: "ml", sure: "high", confirmed: true },
  ],
  text: "Income certificate",
  isSample: true,
};

describe("DocumentCheck (S5) and FileShrinker (S9)", () => {
  it("marks expired income certificate as fix against submission day", () => {
    const res = checkDocument("income_certificate", baseIncomeReading, {
      checkedFor: "2027-02-15",
      nameMatch: { first: "Anil Kumar", second: "അനിൽ കുമാർ", result: "same", personSaid: null },
    });
    expect(res.result).toBe("fix");
    expect(res.reasons).toContain("expired");
    expect(res.expiresOn).toBe("2026-11-30");
  });

  it("never marks an expired old_licence as fix for expired", () => {
    const licenceReading: Reading = {
      docType: "old_licence",
      docLang: "en",
      pages: 1,
      readable: true,
      readBy: "saved",
      noticeId: null,
      details: [
        { name: "holder_name", value: "Anil Kumar", original: "Anil Kumar", lang: "en", sure: "high", confirmed: true },
        { name: "birth_date", value: "1983-05-14", original: "14/05/1983", lang: "en", sure: "high", confirmed: true },
        { name: "expiry_date", value: "2025-10-27", original: "27/10/2025", lang: "en", sure: "high", confirmed: true },
        { name: "vehicle_class", value: "LMV", original: "LMV", lang: "en", sure: "high", confirmed: true },
      ],
      text: "Driving Licence",
      isSample: true,
    };

    const res = checkDocument("old_licence", licenceReading, {
      checkedFor: "2027-01-10",
    });
    expect(res.result).toBe("ready");
    expect(res.reasons).toEqual([]);
  });

  it("asks person when nameMatch is unsure", () => {
    const validIncome: Reading = {
      ...baseIncomeReading,
      details: [
        { name: "holder_name", value: "അനിൽ കുമാർ", original: "അനിൽ കുമാർ", lang: "ml", sure: "high", confirmed: true },
        { name: "issue_date", value: "2026-12-01", original: "01/12/2026", lang: "ml", sure: "high", confirmed: true },
        { name: "expiry_date", value: null, original: null, lang: "ml", sure: "high", confirmed: true },
      ],
    };
    const res = checkDocument("income_certificate", validIncome, {
      checkedFor: "2027-02-15",
      nameMatch: { first: "Anil K", second: "അനിൽ കുമാർ", result: "unsure", personSaid: null },
    });
    expect(res.result).toBe("ask_person");
  });

  it("marks income certificate as fix/expired when issued before notice certificateFrom", () => {
    const validIncome: Reading = {
      ...baseIncomeReading,
      details: [
        { name: "holder_name", value: "അനിൽ കുമാർ", original: "അനിൽ കുമാർ", lang: "ml", sure: "high", confirmed: true },
        { name: "issue_date", value: "2026-06-01", original: "01/06/2026", lang: "ml", sure: "high", confirmed: true },
        { name: "expiry_date", value: null, original: null, lang: "ml", sure: "high", confirmed: true },
      ],
    };
    const res = checkDocument("income_certificate", validIncome, {
      checkedFor: "2027-02-15",
      certificateFrom: "2026-09-01",
    });
    expect(res.result).toBe("fix");
    expect(res.reasons).toContain("expired");
  });

  it("caps a multi-page PDF to 10 pages in shrinkFile", async () => {
    const doc = await PDFDocument.create();
    for (let i = 0; i < 12; i++) doc.addPage();
    const bytes = await doc.save();
    const file = new File([new Uint8Array(bytes)], "big.pdf", {
      type: "application/pdf",
    });

    const { result } = await shrinkFile(file);
    expect(result.pages).toBe(10);
    expect(result.fits).toBe(true);
  });
});
