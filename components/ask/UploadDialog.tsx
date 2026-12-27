"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { SampleTile } from "@/components/samples/SampleTile";
import tiles from "@/components/samples/Samples.module.css";
import { FileDrop } from "@/components/upload/FileDrop";
import { explain, Fraud, Preview, Problem, Working } from "@/components/upload/parts";
import { Button } from "@/components/Button";
import type { TextKey } from "@/components/words/files";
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
import { warmOcr } from "@/lib/reading/ocr";
import s from "./Ask.module.css";

type Props = {
  /** The kind of document Marga asked for. Without one, every sample is offered. */
  docType: DocType | null;
  paper: Paper | null;
  onSample: (id: string) => void;
  /** `again` reads the same file once more, with more care. */
  onReading: (reading: AgentReading, again: () => Promise<AgentReading>) => void;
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

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [maskedItems, setMaskedItems] = useState<string[]>([]);
  const [maskedReadyFile, setMaskedReadyFile] = useState<File | null>(null);
  const [isImageMasked, setIsImageMasked] = useState(false);
  const [cachedOcr, setCachedOcr] = useState<{
    text: string;
    confidence: number;
  } | null>(null);
  const [spamWarning, setSpamWarning] = useState<FormCheck | null>(null);
  const [status, setStatus] = useState<TextKey | "">("");
  const [error, setError] = useState<TextKey | "">("");

  // The text reader is started while the person is still choosing a file.
  useEffect(warmOcr, []);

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

  async function handleFile(file: File) {
    resetUpload();
    setStatus("status.preparing");

    try {
      const prepared = await prepareDocumentContent(file, 3);
      const firstOcrPage = prepared.pages.find(
        (p) => p.method === "ocr" && p.image
      );

      if (firstOcrPage?.image) {
        const blurry = await isImageBlurry(firstOcrPage.image.dataUrl);
        if (blurry) {
          setStatus("");
          setError("fix.not_readable");
          return;
        }

        const masked = await maskSensitiveImage(firstOcrPage.image.dataUrl);
        if (masked.isBlurry) {
          setStatus("");
          setError("fix.not_readable");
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
      setError(explain(err));
    }
  }

  async function handleConfirmMaskedAndRead() {
    if (!maskedReadyFile || status) return;
    setError("");
    setSpamWarning(null);
    setStatus("status.reading");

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

      const file = maskedReadyFile;
      onReading(result as unknown as AgentReading, async () => {
        const second = await readDocument(file, { visitorId: "local-visitor", alreadyMasked: isImageMasked, deep: true });
        return second as unknown as AgentReading;
      });
    } catch (err) {
      setStatus("");
      setError(explain(err, "error.went_wrong"));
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

        {!maskedReadyFile && !spamWarning && (
          <FileDrop
            compact
            accept=".pdf,image/jpeg,image/png"
            busy={Boolean(status)}
            onFile={(file) => void handleFile(file)}
          />
        )}

        {status && !maskedReadyFile && <Working status={status} />}

        {error && <Problem error={error} />}

        {maskedReadyFile && !spamWarning && (
          <Preview
            picture={previewUrl}
            hidden={maskedItems}
            busy={Boolean(status)}
            status={status}
            onRead={() => void handleConfirmMaskedAndRead()}
            onCancel={resetUpload}
          />
        )}

        {spamWarning && (
          <Fraud signs={spamWarning.signs}>
            <Button kind="secondary" icon="cross" onClick={resetUpload}>
              {t("button.cancel")}
            </Button>
          </Fraud>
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
