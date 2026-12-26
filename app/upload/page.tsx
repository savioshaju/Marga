"use client";

import { useState } from "react";
import Link from "next/link";
import { readDocument, type Reading, type ReadingDetail } from "@/lib/reading";
import { checkDocument, type DocumentCheck } from "@/lib/documents";
import { getSampleReading, SAMPLES } from "@/lib/documents/samples";
import { getSavedAudioClip } from "@/lib/documents/audio";

export default function UploadPage() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const [reading, setReading] = useState<Reading | null>(null);
  const [draftDetails, setDraftDetails] = useState<ReadingDetail[]>([]);
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [confirmed, setConfirmed] = useState<boolean>(false);

  const [docCheck, setDocCheck] = useState<DocumentCheck | null>(null);
  const [personSaid, setPersonSaid] = useState<boolean | null>(null);

  function resetAll() {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPendingFile(null);
    setZoomed(false);
    setReading(null);
    setDraftDetails([]);
    setStatus("");
    setError("");
    setConfirmed(false);
    setDocCheck(null);
    setPersonSaid(null);
  }

  async function processFile(file: File) {
    setError("");
    setConfirmed(false);
    setReading(null);
    setDocCheck(null);
    setStatus("Reading your notice…");

    try {
      const result = await readDocument(file, {
        visitorId: "local-visitor",
      });
      setReading(result);
      setDraftDetails(result.details);
      setStatus("");
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Could not read file");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    resetAll();

    if (file.type.startsWith("image/")) {
      setPendingFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      void processFile(file);
    }
  }

  function handleLoadSample(sampleId: string) {
    if (!sampleId) return;
    resetAll();
    const sample = SAMPLES.find((s) => s.sample.id === sampleId);
    const saved = getSampleReading(sampleId);
    if (sample && saved) {
      setPreviewUrl(`/samples/${sample.sample.id}.jpg`);
      setReading(saved);
      setDraftDetails(saved.details);
    }
  }

  function updateDetailValue(name: string, nextValue: string) {
    setConfirmed(false);
    setDraftDetails((prev) =>
      prev.map((d) => (d.name === name ? { ...d, value: nextValue, confirmed: false } : d))
    );
  }

  function handleConfirm() {
    if (!reading) return;
    const confirmedDetails = draftDetails.map((d) => ({ ...d, confirmed: true }));
    const updatedReading: Reading = { ...reading, details: confirmedDetails };
    setReading(updatedReading);
    setDraftDetails(confirmedDetails);
    setConfirmed(true);

    if (updatedReading.docType !== "unknown") {
      const chk = checkDocument(updatedReading.docType, updatedReading, {
        checkedFor: "2027-02-15",
      });
      setDocCheck(chk);
    }
  }

  function handleAskPerson(answer: boolean) {
    if (!reading || reading.docType === "unknown") return;
    setPersonSaid(answer);
    const chk = checkDocument(reading.docType, reading, {
      checkedFor: "2027-02-15",
      nameMatch: {
        first: "Applicant",
        second: "Document Holder",
        result: "unsure",
        personSaid: answer,
      },
    });
    setDocCheck(chk);
  }

  const audioClip = getSavedAudioClip(
    "question.is_this_right",
    reading?.docLang ?? "en"
  );

  return (
    <main className="shell">
      <div className="task">
        <p style={{ marginBottom: "0.75rem" }}>
          <Link href="/" style={{ color: "var(--teal)", fontWeight: 700 }}>
            Back
          </Link>
        </p>

        <h1 style={{ fontSize: "clamp(2rem, 4vw, 3rem)", marginTop: 0 }}>
          Upload a document
        </h1>

        <p
          style={{
            background: "var(--sand)",
            padding: "0.9rem 1rem",
            borderRadius: 12,
            border: "1px solid var(--line)",
          }}
        >
          Please use only our sample documents here. Never share your OTP or
          password, and never upload real Aadhaar cards.
        </p>

        <div className="field" style={{ marginTop: "1.5rem" }}>
          <label htmlFor="doc-upload" style={{ fontWeight: 700 }}>
            Choose a PDF, JPG, or PNG
          </label>
          <input
            id="doc-upload"
            type="file"
            accept=".pdf,image/jpeg,image/png"
            aria-describedby={error ? "upload-error" : undefined}
            onChange={handleFileChange}
          />
        </div>

        <div className="field">
          <label htmlFor="sample-picker" style={{ fontWeight: 700 }}>
            Or try a saved sample (works without AI)
          </label>
          <select
            id="sample-picker"
            defaultValue=""
            onChange={(e) => handleLoadSample(e.target.value)}
          >
            <option value="" disabled>
              Select one of the 12 samples…
            </option>
            {SAMPLES.map((s) => (
              <option key={s.sample.id} value={s.sample.id}>
                {s.sample.id}: {s.sample.title} ({s.sample.docLang})
              </option>
            ))}
          </select>
        </div>

        {previewUrl && (
          <section
            style={{
              marginTop: "1.5rem",
              padding: "1.25rem",
              background: "var(--white)",
              border: "1px solid var(--line)",
              borderRadius: 16,
            }}
          >
            <h2 style={{ marginTop: 0 }}>Review your photo</h2>
            <div style={{ overflow: "auto", maxHeight: 420 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Selected document preview"
                style={{
                  width: zoomed ? "160%" : "100%",
                  height: "auto",
                  borderRadius: 8,
                  border: "1px solid var(--line)",
                }}
              />
            </div>

            <div className="row actions" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setZoomed((z) => !z)}
              >
                {zoomed ? "Reset zoom" : "Zoom in"}
              </button>

              {pendingFile && !reading && (
                <>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => void processFile(pendingFile)}
                  >
                    Use this photo
                  </button>
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={resetAll}
                  >
                    Take another photo
                  </button>
                </>
              )}
            </div>
          </section>
        )}

        {status && (
          <p
            role="status"
            aria-live="polite"
            style={{ marginTop: "1rem", fontWeight: 700 }}
          >
            {status}
          </p>
        )}

        {error && (
          <p
            id="upload-error"
            role="alert"
            style={{ marginTop: "1rem", color: "var(--error)", fontWeight: 700 }}
          >
            {error}
          </p>
        )}

        {reading && (
          <section
            style={{
              marginTop: "1.5rem",
              padding: "1.5rem",
              background: "var(--white)",
              border: "1px solid var(--line)",
              borderRadius: 16,
            }}
          >
            <h2 style={{ marginTop: 0 }}>
              {reading.readable
                ? `Found: ${reading.docType.replace(/_/g, " ")} (${reading.docLang})`
                : "Needs a clearer photo"}
            </h2>
            <p style={{ fontSize: "1rem", color: "var(--edge)" }}>
              Pages: {reading.pages} · Read by: {reading.readBy}
            </p>

            {audioClip && (
              <div style={{ marginBottom: "1rem" }}>
                <p style={{ fontSize: "1rem", marginBottom: "0.25rem" }}>
                  <strong>Read aloud:</strong> {audioClip.text}
                </p>
                <audio controls src={audioClip.file} preload="none" />
              </div>
            )}

            {draftDetails.length > 0 ? (
              <div>
                <p style={{ fontWeight: 700 }}>
                  Check and edit any misread name, date, or amount before
                  confirming:
                </p>
                {draftDetails.map((d) => (
                  <div className="field" key={d.name}>
                    <label htmlFor={`detail-${d.name}`}>{d.name}</label>
                    <input
                      id={`detail-${d.name}`}
                      type="text"
                      value={
                        Array.isArray(d.value)
                          ? d.value.join(", ")
                          : d.value !== null
                          ? String(d.value)
                          : ""
                      }
                      placeholder="Not found in this notice"
                      onChange={(e) => updateDetailValue(d.name, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p>
                No readable details were found. Please take another photo in
                brighter light.
              </p>
            )}

            <div className="row actions" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn primary"
                onClick={handleConfirm}
              >
                Is this right? Yes, confirm
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={resetAll}
              >
                Take another photo
              </button>
            </div>

            {confirmed && docCheck && (
              <div
                style={{
                  marginTop: "1.25rem",
                  padding: "1rem",
                  borderRadius: 12,
                  background:
                    docCheck.result === "ready" ? "var(--mint)" : "var(--sand)",
                  border: "1px solid var(--line)",
                }}
              >
                <p style={{ margin: 0, fontWeight: 700 }}>
                  Document check:{" "}
                  {docCheck.result === "ready"
                    ? "Ready"
                    : docCheck.result === "ask_person"
                    ? "Are these the same person?"
                    : `Fix (${docCheck.reasons.join(", ")})`}
                </p>
                {docCheck.result === "ask_person" && personSaid === null && (
                  <div className="row actions" style={{ marginTop: "0.75rem" }}>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => handleAskPerson(true)}
                    >
                      Yes, same person
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => handleAskPerson(false)}
                    >
                      No, different person
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
