"use client";

import { useState } from "react";
import Link from "next/link";
import {
  prepareDocumentPages,
  type PreparedPage,
} from "@/lib/reading/prepare";

export default function DocumentsTestPage() {
  const [pages, setPages] = useState<PreparedPage[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");

  async function handleFile(file: File) {
    setError("");
    setPages([]);
    setFileName(file.name);
    setStatus("Preparing document…");

    try {
      const prepared = await prepareDocumentPages(file, 3);
      setPages(prepared);
      setStatus("");
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Could not prepare file.");
    }
  }

  function onFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void handleFile(file);
  }

  async function loadSampleLicence() {
    setError("");
    setStatus("Loading sample licence JPG…");
    try {
      const res = await fetch("/samples/sample-01.jpg");
      if (!res.ok) throw new Error("Could not load sample-01.jpg");
      const blob = await res.blob();
      const file = new File([blob], "sample-01.jpg", { type: "image/jpeg" });
      await handleFile(file);
    } catch (err) {
      setStatus("");
      setError(
        err instanceof Error ? err.message : "Could not load sample licence."
      );
    }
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
          Test: Document Reading (Step 1)
        </h1>

        <p
          style={{
            background: "var(--sand)",
            padding: "0.9rem 1rem",
            borderRadius: 12,
            border: "1px solid var(--line)",
          }}
        >
          Please upload sample documents only. Never upload real Aadhaar cards,
          OTPs, or passwords.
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
          <h2 style={{ marginTop: 0 }}>1. Upload &amp; Prepare</h2>

          <div className="field">
            <label htmlFor="step1-upload" style={{ fontWeight: 700 }}>
              Choose an image or PDF
            </label>
            <input
              id="step1-upload"
              type="file"
              accept="image/*,application/pdf"
              aria-describedby={error ? "step1-error" : undefined}
              onChange={onFileInputChange}
            />
          </div>

          <div className="row actions">
            <button
              type="button"
              className="btn primary"
              onClick={loadSampleLicence}
            >
              Load sample licence JPG
            </button>
          </div>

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
              id="step1-error"
              role="alert"
              style={{
                marginTop: "1rem",
                color: "var(--error)",
                fontWeight: 700,
              }}
            >
              {error}
            </p>
          )}

          {pages.length > 0 && (
            <div style={{ marginTop: "1.5rem" }}>
              <h3 style={{ marginTop: 0 }}>
                Prepared preview ({fileName} · {pages.length}{" "}
                {pages.length === 1 ? "page" : "pages"})
              </h3>
              {pages.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    marginBottom: "1rem",
                    padding: "0.75rem",
                    background: "var(--paper)",
                    borderRadius: 12,
                    border: "1px solid var(--line)",
                  }}
                >
                  <p style={{ margin: "0 0 0.5rem 0", fontSize: "1rem" }}>
                    Page {idx + 1}: {p.width}×{p.height} px · {p.kb} KB (JPEG)
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.dataUrl}
                    alt={`Prepared page ${idx + 1}`}
                    style={{
                      maxWidth: "100%",
                      height: "auto",
                      borderRadius: 8,
                      border: "1px solid var(--line)",
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
