"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { IsThisRight } from "@/components/ask/IsThisRight";
import { FileDrop } from "@/components/upload/FileDrop";
import { explain, Fraud, Outcome, Preview, Problem, Steps, Working } from "@/components/upload/parts";
import s from "@/components/upload/Upload.module.css";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { VillageGround } from "@/components/VillageGround";
import { clearStart, readStart, setStart } from "@/lib/agent/start";
import type { Paper, Reading as AgentReading } from "@/lib/agent/parts/types";
import { checkForm } from "@/lib/checks";
import type { FormCheck } from "@/lib/checks/types";
import { readDocument, type Reading } from "@/lib/reading";
import { prepareDocumentContent } from "@/lib/reading/prepare";
import { isImageBlurry, maskSensitiveImage } from "@/lib/reading/mask-image";
import { warmOcr } from "@/lib/reading/ocr";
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

  const [reading, setReading] = useState<Reading | null>(null);
  const [formCheck, setFormCheck] = useState<FormCheck | null>(null);
  const [docCheck, setDocCheck] = useState<DocumentCheck | null>(null);
  const [status, setStatus] = useState<TextKey | "">("");
  const [error, setError] = useState<TextKey | "">("");
  const [readAgain, setReadAgain] = useState(false);

  // The text reader is started while the person is still choosing a file.
  useEffect(warmOcr, []);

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
    setReading(null);
    setFormCheck(null);
    setDocCheck(null);
    setStatus("");
    setError("");
    setReadAgain(false);
  }

  /** The first "No" has the paper read again, with more care. The second asks for a new upload. */
  async function handleReadingNo() {
    const file = maskedReadyFile;
    if (!file || readAgain) return lost();
    setReadAgain(true);
    setReading(null);
    setStatus("status.reading_again");
    // "Checking again" stays long enough to be seen.
    const [second] = await Promise.all([
      readDocument(file, { visitorId: "local-visitor", alreadyMasked: isImageMasked, deep: true }).catch(() => null),
      new Promise((done) => setTimeout(done, 1800)),
    ]);
    if (!second?.readable) return lost();
    setFormCheck(checkForm(second));
    setReading(second);
    setStatus("");
  }

  function lost() {
    resetAll();
    setError("error.cannot_detect");
  }

  async function prepareAndMaskFile(file: File) {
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
    if (!maskedReadyFile) return;
    setError("");
    setReading(null);
    setFormCheck(null);
    setDocCheck(null);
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
      setFormCheck(latestFormCheck);
      setReading(result);
      setStatus("");
    } catch (err) {
      setStatus("");
      setError(explain(err, "error.went_wrong"));
    }
  }

  function handleFile(file: File) {
    resetAll();
    void prepareAndMaskFile(file);
  }

  function handleReadingYes() {
    if (!reading) return;
    const confirmedReading: Reading = {
      ...reading,
      details: reading.details.map((d) => ({ ...d, confirmed: true })),
    };

    // A notice is not a paper to check: it goes on to Marga, which makes the plan from it.
    if (targetPaper || confirmedReading.docType === "scholarship_notice") {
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

  /** The person says whether the name on the paper is theirs, and the paper is checked again. */
  function answerSamePerson(same: boolean) {
    if (!reading) return;
    const paper = (
      reading.docType === "unknown" ? "other_form" : reading.docType
    ) as Paper;
    setDocCheck(
      checkDocument(paper, reading, {
        checkedFor: new Date().toISOString().slice(0, 10),
        nameMatch: {
          first: "Applicant",
          second: "Holder",
          result: same ? "same" : "different",
          personSaid: same,
        },
      })
    );
  }

  const isSpamWarning = formCheck?.result === "warning";
  const checking = Boolean(maskedReadyFile) && !reading;
  const step = docCheck || isSpamWarning ? 3 : reading ? 2 : checking ? 1 : 0;

  const another = (
    <Button kind="secondary" icon="upload" onClick={resetAll}>
      {t("button.another_file")}
    </Button>
  );

  return (
    <PageFrame title={t("button.take_photo")} back="/ask" wide>
      <div className={s.columns}>
        <div className={s.main}>
          <Steps at={step} />

          {!maskedReadyFile && (
            <>
              <FileDrop
                id="doc-upload"
                accept=".pdf,image/jpeg,image/png"
                busy={Boolean(status)}
                onFile={handleFile}
              />
              {status && <Working status={status} />}
            </>
          )}

          {error && <Problem error={error} />}

          {readAgain && status && <Working status={status} />}

          {checking && !readAgain && (
            <Preview
              picture={previewUrl}
              hidden={maskedItems}
              busy={Boolean(status)}
              status={status}
              onRead={() => void handleConfirmMaskedAndRead()}
              onCancel={resetAll}
            />
          )}

          {isSpamWarning && formCheck && (
            <Fraud signs={formCheck.signs}>{another}</Fraud>
          )}

          {!isSpamWarning && reading && !docCheck && (
            <div className={s.confirm}>
              {formCheck?.result === "cannot_confirm" &&
                formCheck.signs.length > 0 && (
                  <p className="note" data-read>
                    {t("form.cannot_confirm")} <q>{formCheck.signs[0].found}</q>
                  </p>
                )}
              <IsThisRight
                reading={reading as unknown as AgentReading}
                onYes={handleReadingYes}
                checked={readAgain}
                onNo={() => void handleReadingNo()}
              />
            </div>
          )}

          {docCheck?.result === "ready" && (
            <Outcome tone="good" title={t("state.ready")} lines={[t("label.paper_ready")]}>
              <Button kind="primary" icon="send" href="/ask">
                {t("button.go_on")}
              </Button>
              {another}
            </Outcome>
          )}

          {docCheck?.result === "ask_person" && (
            <Outcome tone="ask" title={t("question.paper_person")}>
              <Button kind="primary" icon="check" onClick={() => answerSamePerson(true)}>
                {t("button.yes")}
              </Button>
              <Button kind="secondary" icon="cross" onClick={() => answerSamePerson(false)}>
                {t("button.no")}
              </Button>
              {another}
            </Outcome>
          )}

          {docCheck?.result === "fix" && (
            <Outcome
              tone="fix"
              title={t("label.paper_fix")}
              lines={docCheck.reasons.map((reason) => t(`fix.${reason}`))}
            >
              {another}
            </Outcome>
          )}
        </div>

        <aside className={s.side}>
          <div className={s.tips}>
            <h2>{t("label.tips")}</h2>
            <ul>
              <li>
                <Icon name="sun" />
                {t("label.tip_light")}
              </li>
              <li>
                <Icon name="file" />
                {t("label.tip_flat")}
              </li>
              <li>
                <Icon name="camera" />
                {t("label.tip_whole")}
              </li>
            </ul>
          </div>
          <div className={s.sample}>
            <Button kind="quiet" icon="file" href="/proof">
              {t("button.try_sample")}
            </Button>
            <p>{t("label.samples_invented")}</p>
          </div>
        </aside>
      </div>
      <VillageGround />
    </PageFrame>
  );
}
