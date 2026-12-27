import { describe, expect, it } from "vitest";
import { checkDocument } from "./check";
import { getSampleReading } from "./samples";
import type { Reading } from "@/lib/reading/types";

describe("checkDocument compatibility (S5)", () => {
  it("matches the sample-03 schema example with Journey", () => {
    const sample03 = getSampleReading("sample-03");
    expect(sample03).not.toBeNull();

    const res = checkDocument(
      "income_certificate",
      sample03!,
      {
        facts: {
          holderName: "Anil Kumar",
          submitOn: null,
          collegeDate: "2027-02-15",
          lastDate: null,
          certificateFrom: null,
        },
      },
      12
    );

    expect(res).toEqual({
      paper: "income_certificate",
      result: "fix",
      reasons: ["expired"],
      expiresOn: "2026-11-30",
      checkedFor: "2027-02-15",
      nameMatch: {
        first: "Anil Kumar",
        second: "അനിൽ കുമാർ",
        result: "same",
        personSaid: null,
      },
    });
  });

  it("ignores unconfirmed details when Journey is passed", () => {
    const unconfirmed: Reading = {
      docType: "income_certificate",
      docLang: "en",
      pages: 1,
      readable: true,
      readBy: "phone",
      noticeId: null,
      details: [
        {
          name: "holder_name",
          value: "Anil Kumar",
          original: "Anil Kumar",
          lang: "en",
          sure: "high",
          confirmed: false,
        },
        {
          name: "issue_date",
          value: "2025-12-01",
          original: "01/12/2025",
          lang: "en",
          sure: "high",
          confirmed: false,
        },
      ],
      text: "Income certificate",
      isSample: false,
    };

    const res = checkDocument("income_certificate", unconfirmed, {
      facts: { holderName: "Anil Kumar", submitOn: "2027-02-15" },
    });

    expect(res.expiresOn).toBeNull();
    expect(res.nameMatch).toBeNull();
    expect(res.result).toBe("ready");
  });

  it("supports an optional validity-months callback", () => {
    const sample04 = getSampleReading("sample-04")!;
    const res = checkDocument(
      "income_certificate",
      sample04,
      {
        facts: {
          holderName: "Anil Kumar",
          submitOn: "2027-07-01",
        },
      },
      () => 6
    );

    expect(res.expiresOn).toBe("2027-05-31");
    expect(res.result).toBe("fix");
    expect(res.reasons).toContain("expired");
  });

  it("supports Paper values ration_card and fee", () => {
    const unknownReading: Reading = {
      docType: "other_form",
      docLang: "en",
      pages: 1,
      readable: true,
      readBy: "phone",
      noticeId: null,
      details: [],
      text: "Ration card",
      isSample: false,
    };

    const res = checkDocument("ration_card", unknownReading, {
      checkedFor: "2027-01-10",
    });
    expect(res.paper).toBe("ration_card");
    expect(res.result).toBe("fix");
    expect(res.reasons).toContain("wrong_type");
  });

  it("never marks an expired old_licence as fix for expired", () => {
    const sample02 = getSampleReading("sample-02")!;
    const res = checkDocument("old_licence", sample02, {
      facts: { submitOn: "2026-12-27" },
    });
    expect(res.result).toBe("ready");
    expect(res.reasons).toEqual([]);
  });
});
