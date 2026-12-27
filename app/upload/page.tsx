"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { PageFrame } from "@/components/PageFrame";
import { IsThisRight } from "@/components/ask/IsThisRight";
import { useWords } from "@/components/words/WordsProvider";
import { clearStart, readStart, setStart } from "@/lib/agent/start";
import type { Paper, Reading as AgentReading } from "@/lib/agent/parts/types";
import { checkForm } from "@/lib/checks";
import type { FormCheck } from "@/lib/checks/types";
import { readDocument, type Reading } from "@/lib/reading";
import { prepareDocumentContent } from "@/lib/reading/prepare";
import { isImageBlurry, maskSensitiveImage } from "@/lib/reading/mask-image";
import { checkDocument, type DocumentCheck } from "@/lib/documents";

async function dataUrlToJpegFile(dataUrl: string, name: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], name, { type: "image/jpeg" });
}

export default function UploadPage() {
  const router = useRouter();
  const { t } = useWords();

  const [targetPaper, setTargetPaper] = useState<Paper | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [maskedItems, setMaskedItems] = useState<string[]>([]);
  const [maskedReadyFile, setMaskedReadyFile] = useState<File | null>(null);
  const [isImageMasked, setIsImageMasked] = useState(false);
  const [cachedOcr, setCachedOcr] = useState<{
    text: string;
    confidence: number;
  } | null>(null);
  const [maskedConfirmed, setMaskedConfirmed] = useState(false);

  const [reading, setReading] = useState<Reading | null>(null);
  const [formCheck, setFormCheck] = useState<FormCheck | null>(null);
  const [docCheck, setDocCheck] = useState<DocumentCheck | null>(null);
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    const started = readStart();
    if (started && "paper" in started && started.paper) {
      setTargetPaper(started.paper);
    }
  }, []);

  function resetAll() {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setMaskedItems([]);
    setMaskedReadyFile(null);
    setIsImageMasked(false);
    setCachedOcr(null);
    setMaskedConfirmed(false);
    setReading(null);
    setFormCheck(null);
    setDocCheck(null);
    setStatus("");
    setError("");
  }

  async function prepareAndMaskFile(file: File) {
    setStatus("Checking image clarity and masking private numbers…");
    try {
      const prepared = await prepareDocumentContent(file, 3);
      const firstOcrPage = prepared.pages.find(
        (p) => p.method === "ocr" && p.image
      );

      if (firstOcrPage?.image) {
        const blurry = await isImageBlurry(firstOcrPage.image.dataUrl);
        if (blurry) {
          setStatus("");
          setError(
            "This image is too blurry to read. Please upload a clearer photo."
          );
          return;
        }

        const masked = await maskSensitiveImage(firstOcrPage.image.dataUrl);
        if (masked.isBlurry) {
          setStatus("");
          setError(
            "This image is too blurry to read. Please upload a clearer photo."
          );
          return;
        }

        const maskedFile = await dataUrlToJpegFile(
          masked.maskedDataUrl,
          "masked-document.jpg"
        );
        setPreviewUrl(masked.maskedDataUrl);
        setMaskedItems(masked.maskedItems);
        setMaskedReadyFile(maskedFile);
        setIsImageMasked(true);
        setCachedOcr({ text: masked.ocrText, confidence: masked.confidence });
        setStatus("");
        return;
      }

      const nativeMasked = Array.from(
        new Set(prepared.pages.flatMap((p) => p.maskedItems ?? []))
      );
      setMaskedItems(nativeMasked);
      setMaskedReadyFile(file);
      setIsImageMasked(false);
      setCachedOcr(null);
      setStatus("");
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Could not prepare file");
    }
  }

  async function handleConfirmMaskedAndRead() {
    if (!maskedReadyFile) return;
    setError("");
    setReading(null);
    setFormCheck(null);
    setDocCheck(null);
    setMaskedConfirmed(true);
    setStatus("Reading your document…");

    try {
      let latestFormCheck: FormCheck | null = null;
      const result = await readDocument(maskedReadyFile, {
        visitorId: "local-visitor",
        alreadyMasked: isImageMasked,
        ocrRunner: cachedOcr ? async () => cachedOcr : undefined,
        checkForm: (r) => {
          latestFormCheck = checkForm(r);
          return latestFormCheck;
        },
      });
      setFormCheck(latestFormCheck);
      setReading(result);
      setStatus("");
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Could not read file");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    resetAll();
    void prepareAndMaskFile(file);
  }

  function handleReadingYes() {
    if (!reading) return;
    const confirmedReading: Reading = {
      ...reading,
      details: reading.details.map((d) => ({ ...d, confirmed: true })),
    };

    if (targetPaper) {
      clearStart();
      setStart({
        message: {
          from: "file",
          text: null,
          button: null,
          paper: targetPaper,
          reading: confirmedReading as unknown as AgentReading,
        },
      });
      router.push("/ask");
      return;
    }

    const paper = (
      confirmedReading.docType === "unknown"
        ? "other_form"
        : confirmedReading.docType
    ) as Paper;
    const chk = checkDocument(paper, confirmedReading, {
      checkedFor: new Date().toISOString().slice(0, 10),
    });
    setDocCheck(chk);
  }

  const isSpamWarning = formCheck?.result === "warning";

  return (
    <PageFrame title={t("button.take_photo")} back="/ask">
      <p className="note" data-read>
        {t("label.samples_invented")}
      </p>

      <div className="field">
        <label htmlFor="doc-upload">PDF, JPG or PNG</label>
        <input
          id="doc-upload"
          type="file"
          accept=".pdf,image/jpeg,image/png"
          onChange={handleFileChange}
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

      {(previewUrl || maskedReadyFile) && !reading && (
        <section className="card">
          {maskedItems.length > 0 && <p>Masked: {maskedItems.join(", ")}</p>}
          {!maskedConfirmed && (
            <p>
              Please confirm nothing private is visible
              before reading.
            </p>
          )}
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Masked document preview"
              style={{ maxWidth: "100%", height: "auto", borderRadius: 12 }}
            />
          )}
          {maskedReadyFile && !maskedConfirmed && (
            <div className="row actions">
              <Button
                kind="primary"
                icon="check"
                onClick={() => void handleConfirmMaskedAndRead()}
              >
                Nothing private visible — Read
              </Button>
              <Button kind="secondary" icon="cross" onClick={resetAll}>
                {t("button.cancel")}
              </Button>
            </div>
          )}
        </section>
      )}

      {isSpamWarning && formCheck && (
        <section className="card" role="alert">
          <p style={{ color: "var(--error)" }} data-read>
            Warning: this looks like spam.
          </p>
          <ul>
            {formCheck.signs.map((s, idx) => (
              <li key={idx}>
                {s.sign}: {s.found}
              </li>
            ))}
          </ul>
          <div className="row actions">
            <Button kind="secondary" onClick={resetAll}>
              Upload another
            </Button>
          </div>
        </section>
      )}

      {!isSpamWarning && reading && !docCheck && (
        <>
          {formCheck?.result === "cannot_confirm" &&
            formCheck.signs.length > 0 && (
              <p className="note" data-read>
                We cannot confirm this form ({formCheck.signs[0].found}).
              </p>
            )}
          <IsThisRight
            reading={reading as unknown as AgentReading}
            onYes={handleReadingYes}
            onNo={resetAll}
          />
        </>
      )}

      {docCheck && (
        <section className="card">
          <p data-read>
            {docCheck.result === "ready"
              ? t("state.ready")
              : docCheck.result === "ask_person"
              ? "Are these the same person?"
              : `${t("state.fix")}: ${docCheck.reasons.join(", ")}`}
          </p>
          <div className="row actions">
            {docCheck.result === "ask_person" && reading && (
              <>
                <Button
                  kind="primary"
                  onClick={() => {
                    const paper = (
                      reading.docType === "unknown"
                        ? "other_form"
                        : reading.docType
                    ) as Paper;
                    setDocCheck(
                      checkDocument(paper, reading, {
                        checkedFor: new Date().toISOString().slice(0, 10),
                        nameMatch: {
                          first: "Applicant",
                          second: "Holder",
                          result: "same",
                          personSaid: true,
                        },
                      })
                    );
                  }}
                >
                  {t("button.yes")}
                </Button>
                <Button
                  kind="secondary"
                  onClick={() => {
                    const paper = (
                      reading.docType === "unknown"
                        ? "other_form"
                        : reading.docType
                    ) as Paper;
                    setDocCheck(
                      checkDocument(paper, reading, {
                        checkedFor: new Date().toISOString().slice(0, 10),
                        nameMatch: {
                          first: "Applicant",
                          second: "Holder",
                          result: "different",
                          personSaid: false,
                        },
                      })
                    );
                  }}
                >
                  {t("button.no")}
                </Button>
              </>
            )}
            <Button kind="secondary" onClick={resetAll}>
              Upload another
            </Button>
          </div>
        </section>
      )}
    </PageFrame>
  );
}
