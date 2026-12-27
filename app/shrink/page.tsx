"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { PageFrame } from "@/components/PageFrame";
import { shrinkFile, type ShrunkFile } from "@/lib/documents";

export default function ShrinkPage() {
  const [result, setResult] = useState<ShrunkFile | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>("marga-shrunk.jpg");
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setResult(null);
    setStatus("Shrinking file…");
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
    <PageFrame title="File shrinker" back="/ask">
      <p data-read>
        Prepares photos or PDFs to fit Kerala e-District upload limits (100 KB
        per page, up to 10 pages).
      </p>

      <div className="field">
        <label htmlFor="shrink-upload">Choose a photo or PDF</label>
        <input
          id="shrink-upload"
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          onChange={handleFile}
        />
      </div>

      {status && (
        <p role="status" aria-live="polite">
          {status}
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "var(--error)" }}>
          {error}
        </p>
      )}

      {result && (
        <section className="card">
          <p data-read>
            Pages: {result.pages} · Size per page: {result.kbPerPage.join(", ")}{" "}
            KB · Fits limit: {result.fits ? "Yes" : "No"}
          </p>
          {downloadUrl && (
            <div className="row actions">
              <a
                href={downloadUrl}
                download={downloadName}
                className="btn primary"
              >
                Download ({downloadName})
              </a>
              <Button
                kind="secondary"
                onClick={() => {
                  setResult(null);
                  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
                  setDownloadUrl(null);
                }}
              >
                Reset
              </Button>
            </div>
          )}
        </section>
      )}
    </PageFrame>
  );
}
