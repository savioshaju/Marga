"use client";

import { useState } from "react";
import Link from "next/link";
import { checkDocument, type Journey } from "@/lib/documents/check";
import { getSampleReading } from "@/lib/documents/samples";
import type { DocumentCheck } from "@/lib/documents/types";

const EXAMPLE_JOURNEY: Journey = {
  facts: {
    holderName: "Anil Kumar",
    submitOn: null,
    collegeDate: "2027-02-15",
    lastDate: null,
    certificateFrom: null,
  },
};

function formatCheckLine(check: DocumentCheck): string {
  if (check.result === "ready") return "Ready";
  if (check.result === "ask_person") return "Are these the same person?";
  if (check.reasons.includes("expired")) {
    return "Fix: this certificate has expired.";
  }
  return `Fix: ${check.reasons.join(", ")}`;
}

export default function DocumentsTestPage() {
  const [result, setResult] = useState<DocumentCheck | null>(null);

  function runExample() {
    const sample03 = getSampleReading("sample-03");
    if (!sample03) return;
    const check = checkDocument(
      "income_certificate",
      sample03,
      EXAMPLE_JOURNEY,
      12
    );
    setResult(check);
  }

  return (
    <main className="shell">
      <div className="task">
        <p style={{ marginBottom: "0.75rem" }}>
          <Link href="/" style={{ color: "var(--teal)", fontWeight: 700 }}>
            Back
          </Link>
        </p>

        <h1 style={{ fontSize: "clamp(2rem, 4vw, 2.75rem)", marginTop: 0 }}>
          Test: Documents (Step 1 — checkDocument)
        </h1>

        <p
          style={{
            background: "var(--sand)",
            padding: "0.9rem 1rem",
            borderRadius: 12,
            border: "1px solid var(--line)",
          }}
        >
          Please upload sample documents only. Never share your OTP or password.
        </p>

        <section
          style={{
            background: "var(--white)",
            border: "1px solid var(--line)",
            borderRadius: 16,
            padding: "1.5rem",
            marginTop: "1.5rem",
          }}
        >
          <h2 style={{ marginTop: 0 }}>Example: sample-03 (Income Certificate)</h2>
          <p>
            Paper: <code>income_certificate</code> · Sample: <code>sample-03</code>{" "}
            (holder <code>അനിൽ കുമാർ</code>, issued <code>2025-12-01</code>, no
            expiry date) · Journey: <code>Anil Kumar</code>, collegeDate{" "}
            <code>2027-02-15</code> · Validity: <code>12 months</code>
          </p>

          <div className="row actions">
            <button
              type="button"
              className="btn primary"
              onClick={runExample}
            >
              Run checkDocument example
            </button>
          </div>

          {result && (
            <div style={{ marginTop: "1.25rem" }}>
              <p
                style={{
                  fontWeight: 700,
                  color:
                    result.result === "ready" ? "var(--teal)" : "var(--error)",
                }}
              >
                {formatCheckLine(result)}
              </p>
              <pre
                style={{
                  background: "var(--paper)",
                  padding: "1rem",
                  borderRadius: 12,
                  border: "1px solid var(--line)",
                  overflowX: "auto",
                  fontSize: "0.95rem",
                }}
              >
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
