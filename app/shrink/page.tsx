"use client";

import { useState } from "react";
import Link from "next/link";
import { shrinkFile, type ShrunkFile } from "@/lib/documents";

export default function ShrinkPage() {
  const [result, setResult] = useState<ShrunkFile | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>("marga-shrunk.jpg");
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setResult(null);
    setStatus("Shrinking your file…");
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);

    try {
      const { result: shrunk, blob } = await shrinkFile(file);
      setResult(shrunk);
      setDownloadName(
        file.type === "application/pdf" ? "marga-shrunk.pdf" : "marga-shrunk.jpg"
      );
      setDownloadUrl(URL.createObjectURL(blob));
      setStatus("");
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Could not shrink file");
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

        <h1 style={{ fontSize: "clamp(2rem, 4vw, 3rem)", marginTop: 0 }}>
          File shrinker
        </h1>
        <p>
          Prepares photos or PDFs to fit Kerala e-District upload limits (100 KB
          per page, up to 10 pages).
        </p>

        <div className="field">
          <label htmlFor="shrink-upload" style={{ fontWeight: 700 }}>
            Choose a photo or PDF
          </label>
          <input
            id="shrink-upload"
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            aria-describedby={error ? "shrink-error" : undefined}
            onChange={handleFile}
          />
        </div>

        {status && (
          <p role="status" aria-live="polite" style={{ fontWeight: 700 }}>
            {status}
          </p>
        )}

        {error && (
          <p
            id="shrink-error"
            role="alert"
            style={{ color: "var(--error)", fontWeight: 700 }}
          >
            {error}
          </p>
        )}

        {result && (
          <section
            style={{
              marginTop: "1.5rem",
              padding: "1.5rem",
              background: "var(--white)",
              border: "1px solid var(--line)",
              borderRadius: 16,
            }}
          >
            <p style={{ marginTop: 0 }}>
              <strong>Pages:</strong> {result.pages} ·{" "}
              <strong>Size per page:</strong> {result.kbPerPage.join(", ")} KB ·{" "}
              <strong>Fits limit:</strong> {result.fits ? "Yes" : "No"}
            </p>
            {downloadUrl && (
              <div className="row actions">
                <a
                  href={downloadUrl}
                  download={downloadName}
                  className="btn primary"
                >
                  Download shrunk file ({downloadName})
                </a>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
