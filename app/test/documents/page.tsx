"use client";

import { useState } from "react";
import Link from "next/link";
import { hidePrivate } from "@/lib/privacy";
import { checkDocument, type DocumentCheck } from "@/lib/documents";
import { getSampleReading, SAMPLES } from "@/lib/documents/samples";
import { SAVED_AUDIO_CLIPS } from "@/lib/documents/audio";
import type { AiAnswer, WhoAnswered } from "@/lib/ai/types";

export default function DocumentsTestPage() {
  // S3 Privacy Shield state
  const [rawText, setRawText] = useState(
    "Mera OTP 482910 hai, Aadhaar 1234 5678 9012, password: Secret123"
  );
  const masked = hidePrivate(rawText);

  // S2 AI Order state
  const [aiQuestion, setAiQuestion] = useState(
    "How long does an income certificate take?"
  );
  const [disableGemma, setDisableGemma] = useState(false);
  const [disableFlash, setDisableFlash] = useState(false);
  const [disableGroq, setDisableGroq] = useState(false);
  const [disableSarvam, setDisableSarvam] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<AiAnswer | null>(null);
  const [aiError, setAiError] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);

  // S5, S6, S8 Sample & Document Check state
  const [selectedSampleId, setSelectedSampleId] = useState("sample-03");
  const [checkedFor, setCheckedFor] = useState("2027-02-15");
  const [docCheck, setDocCheck] = useState<DocumentCheck | null>(null);

  const selectedSample = SAMPLES.find(
    (s) => s.sample.id === selectedSampleId
  );
  const sampleReading = getSampleReading(selectedSampleId);

  async function runAiTest() {
    setAiLoading(true);
    setAiError("");
    setAiAnswer(null);

    const disabledModels: WhoAnswered[] = [];
    if (disableGemma) disabledModels.push("gemma");
    if (disableFlash) disabledModels.push("flash_lite");
    if (disableGroq) disabledModels.push("groq");
    if (disableSarvam) disabledModels.push("sarvam");

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job: "write",
          lang: "en",
          text: aiQuestion,
          options: [],
          rules: ["income-days@1"],
          image: null,
          visitorId: "savio-test-page",
          disabledModels,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(`${data.error}: ${data.message}`);
      } else {
        setAiAnswer(data as AiAnswer);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setAiLoading(false);
    }
  }

  function runDocCheckTest() {
    if (!sampleReading) return;
    const paper =
      sampleReading.docType === "unknown"
        ? "income_certificate"
        : sampleReading.docType;
    const res = checkDocument(paper, sampleReading, {
      checkedFor,
      nameMatch: {
        first: "Anil Kumar",
        second: "അനിൽ കുമാർ",
        result: "same",
        personSaid: null,
      },
    });
    setDocCheck(res);
  }

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "2rem 1rem" }}>
      <h1>Test: Documents (Savio)</h1>
      <p>
        Standalone test page for S2 (AI order), S3 (Privacy shield), S4 (Upload
        &amp; reading), S5 (Document check), S6 (12 samples), S8 (No-AI mode),
        and S9 (File shrinker).
      </p>

      <nav style={{ display: "flex", gap: "1rem", marginBottom: "2rem" }}>
        <Link href="/upload" style={{ color: "var(--teal)", fontWeight: 700 }}>
          Open /upload (S4)
        </Link>
        <Link href="/shrink" style={{ color: "var(--teal)", fontWeight: 700 }}>
          Open /shrink (S9)
        </Link>
      </nav>

      {/* S3 Privacy Shield */}
      <section style={cardStyle}>
        <h2>S3 · Privacy Shield</h2>
        <textarea
          rows={3}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          style={{ width: "100%", padding: "0.5rem", fontSize: "1rem" }}
        />
        <p>
          <strong>Masked:</strong> <code>{masked.text}</code>
        </p>
        <p>
          <strong>Hidden:</strong>{" "}
          <code>{masked.hidden.join(", ") || "none"}</code>
        </p>
      </section>

      {/* S2 AI Order */}
      <section style={cardStyle}>
        <h2>S2 · AI Order &amp; Visitor Limit</h2>
        <input
          type="text"
          value={aiQuestion}
          onChange={(e) => setAiQuestion(e.target.value)}
          style={{ width: "100%", padding: "0.5rem", fontSize: "1rem" }}
        />
        <div style={{ display: "flex", gap: "1rem", margin: "0.75rem 0", flexWrap: "wrap" }}>
          <label>
            <input
              type="checkbox"
              checked={disableGemma}
              onChange={(e) => setDisableGemma(e.target.checked)}
            />{" "}
            Disable Gemma
          </label>
          <label>
            <input
              type="checkbox"
              checked={disableFlash}
              onChange={(e) => setDisableFlash(e.target.checked)}
            />{" "}
            Disable Flash-Lite
          </label>
          <label>
            <input
              type="checkbox"
              checked={disableGroq}
              onChange={(e) => setDisableGroq(e.target.checked)}
            />{" "}
            Disable Groq
          </label>
          <label>
            <input
              type="checkbox"
              checked={disableSarvam}
              onChange={(e) => setDisableSarvam(e.target.checked)}
            />{" "}
            Disable Sarvam
          </label>
        </div>
        <button
          type="button"
          onClick={runAiTest}
          disabled={aiLoading}
          style={btnStyle}
        >
          {aiLoading ? "Running..." : "Test askAi"}
        </button>
        {aiError && (
          <p style={{ color: "var(--error)", fontWeight: 700 }}>{aiError}</p>
        )}
        {aiAnswer && (
          <pre style={preStyle}>{JSON.stringify(aiAnswer, null, 2)}</pre>
        )}
      </section>

      {/* S5, S6, S8 Samples & Document Check */}
      <section style={cardStyle}>
        <h2>S5 / S6 / S8 · 12 Samples, No-AI Mode &amp; Document Check</h2>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
          <select
            value={selectedSampleId}
            onChange={(e) => {
              setSelectedSampleId(e.target.value);
              setDocCheck(null);
            }}
            style={{ padding: "0.5rem", fontSize: "1rem" }}
          >
            {SAMPLES.map((s) => (
              <option key={s.sample.id} value={s.sample.id}>
                {s.sample.id}: {s.sample.title} ({s.sample.docLang})
              </option>
            ))}
          </select>

          <label>
            Submission date:{" "}
            <input
              type="date"
              value={checkedFor}
              onChange={(e) => setCheckedFor(e.target.value)}
            />
          </label>

          <button type="button" onClick={runDocCheckTest} style={btnStyle}>
            Run checkDocument (S5)
          </button>
        </div>

        {selectedSample && (
          <div style={{ marginTop: "1rem" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/samples/${selectedSample.sample.id}.jpg`}
              alt={selectedSample.sample.title}
              style={{
                maxWidth: "100%",
                height: "auto",
                border: "1px solid var(--line)",
                borderRadius: 8,
              }}
            />
          </div>
        )}

        {docCheck && (
          <pre style={preStyle}>{JSON.stringify(docCheck, null, 2)}</pre>
        )}
      </section>

      {/* S7 Saved Audio */}
      <section style={cardStyle}>
        <h2>S7 · Saved Audio Clips</h2>
        {SAVED_AUDIO_CLIPS.map((clip) => (
          <div key={`${clip.key}-${clip.lang}`} style={{ marginBottom: "1rem" }}>
            <p style={{ margin: "0 0 0.25rem 0" }}>
              <strong>{clip.lang}</strong>: {clip.text}
            </p>
            <audio controls src={clip.file} preload="none" />
          </div>
        ))}
      </section>
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  background: "var(--white)",
  border: "1px solid var(--line)",
  borderRadius: 16,
  padding: "1.25rem",
  marginBottom: "1.5rem",
};

const btnStyle: React.CSSProperties = {
  background: "var(--teal)",
  color: "var(--white)",
  border: "none",
  borderRadius: 12,
  padding: "0.75rem 1.25rem",
  fontWeight: 700,
  cursor: "pointer",
};

const preStyle: React.CSSProperties = {
  background: "var(--paper)",
  padding: "0.75rem",
  borderRadius: 8,
  overflowX: "auto",
  marginTop: "0.75rem",
};
