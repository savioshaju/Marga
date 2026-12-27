"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { SampleTile } from "@/components/samples/SampleTile";
import tiles from "@/components/samples/Samples.module.css";
import { useWords } from "@/components/words/WordsProvider";
import {
  samples,
  type DocType,
  type Paper,
  type Reading as AgentReading,
} from "@/lib/agent/parts";
import { checkForm } from "@/lib/checks";
import type { FormCheck } from "@/lib/checks/types";
import { readDocument } from "@/lib/reading";
import { prepareDocumentContent } from "@/lib/reading/prepare";
import { isImageBlurry, maskSensitiveImage } from "@/lib/reading/mask-image";
import s from "./Ask.module.css";

type Props = {
  /** The kind of document Marga asked for. Without one, every sample is offered. */
  docType: DocType | null;
  paper: Paper | null;
  onSample: (id: string) => void;
  onReading: (reading: AgentReading) => void;
  onClose: () => void;
};

async function dataUrlToJpegFile(dataUrl: string, name: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], name, { type: "image/jpeg" });
}

/** Everything a person can show Marga: their own PDF/photo (masked in browser) or one of our samples. */
export function UploadDialog({
  docType,
  paper,
  onSample,
  onReading,
  onClose,
}: Props) {
  const { t } = useWords();
  const id = useId();
  const wanted = samples.filter((sample) => sample.docType === docType);
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [maskedItems, setMaskedItems] = useState<string[]>([]);
  const [maskedReadyFile, setMaskedReadyFile] = useState<File | null>(null);
  const [isImageMasked, setIsImageMasked] = useState(false);
  const [cachedOcr, setCachedOcr] = useState<{
    text: string;
    confidence: number;
  } | null>(null);
  const [spamWarning, setSpamWarning] = useState<FormCheck | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  // showModal keeps the keyboard inside, closes on Escape and gives focus back to the opener afterwards.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function resetUpload() {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setMaskedItems([]);
    setMaskedReadyFile(null);
    setIsImageMasked(false);
    setCachedOcr(null);
    setSpamWarning(null);
    setStatus("");
    setError("");
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    resetUpload();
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
    if (!maskedReadyFile || status) return;
    setError("");
    setSpamWarning(null);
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
      setStatus("");

      if (latestFormCheck && (latestFormCheck as FormCheck).result === "warning") {
        setSpamWarning(latestFormCheck);
        return;
      }

      onReading(result as unknown as AgentReading);
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Could not read file");
    }
  }

  return (
    <dialog
      ref={dialog}
      className={`dialog ${s.sheet}`}
      aria-labelledby={id}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
    >
      <div className={s.sheetInside}>
        <header>
          <h2 id={id}>{t("button.upload")}</h2>
          <button
            type="button"
            className="btn quiet"
            onClick={onClose}
            aria-label={t("button.cancel")}
          >
            <Icon name="cross" />
          </button>
        </header>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/jpeg,image/png"
          onChange={(e) => void handleFileSelect(e)}
          style={{ display: "none" }}
        />

        {!maskedReadyFile && !spamWarning && (
          <Button
            kind="primary"
            icon="camera"
            disabled={Boolean(status)}
            onClick={() => fileInputRef.current?.click()}
          >
            {t("button.take_photo")}
          </Button>
        )}

        {status && (
          <div role="status" aria-live="polite" className="marga-loading-pill">
            <span className="marga-dots" aria-hidden="true">
              <span className="marga-dot" />
              <span className="marga-dot" />
              <span className="marga-dot" />
            </span>
            <span>{status}</span>
          </div>
        )}

        {error && (
          <p role="alert" style={{ color: "var(--error)" }}>
            {error}
          </p>
        )}

        {maskedReadyFile && !spamWarning && (
          <div className="card">
            {maskedItems.length > 0 && (
              <p>Masked: {maskedItems.join(", ")}</p>
            )}
            <p>
              Please confirm nothing private is visible
              before reading.
            </p>
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Masked document preview"
                style={{ maxWidth: "100%", height: "auto", borderRadius: 12 }}
              />
            )}
            <div className="row actions">
              <Button
                kind="primary"
                icon="check"
                disabled={Boolean(status)}
                onClick={() => void handleConfirmMaskedAndRead()}
              >
                Read
              </Button>
              <Button
                kind="secondary"
                icon="cross"
                disabled={Boolean(status)}
                onClick={resetUpload}
              >
                {t("button.cancel")}
              </Button>
            </div>
          </div>
        )}

        {spamWarning && (
          <div className="card" role="alert">
            <p style={{ color: "var(--error)" }}>
              Warning: this looks like spam.
            </p>
            <ul>
              {spamWarning.signs.map((sign, idx) => (
                <li key={idx}>
                  {sign.sign}: {sign.found}
                </li>
              ))}
            </ul>
            <div className="row actions">
              <Button kind="secondary" onClick={resetUpload}>
                {t("button.cancel")}
              </Button>
            </div>
          </div>
        )}

        {!maskedReadyFile && !spamWarning && (
          <>
            <div>
              <h3>{t("label.choose_sample")}</h3>
              <p className={s.hint}>{t("label.samples_invented")}</p>
            </div>
            <ul className={tiles.list}>
              {(wanted.length > 0 ? wanted : samples).map((sample) => (
                <li key={sample.id}>
                  <SampleTile
                    id={sample.id}
                    onOpen={() => onSample(sample.id)}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </dialog>
  );
}
