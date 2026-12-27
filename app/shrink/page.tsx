"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { FileDrop } from "@/components/upload/FileDrop";
import { explain, Problem, Working } from "@/components/upload/parts";
import s from "@/components/upload/Upload.module.css";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { VillageGround } from "@/components/VillageGround";
import { shrinkFile, type ShrunkFile } from "@/lib/documents";
import { KERALA_EDISTRICT_LIMIT } from "@/lib/documents/shrink";

export default function ShrinkPage() {
  const { t } = useWords();
  const [result, setResult] = useState<ShrunkFile | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>("marga-shrunk.jpg");
  const [sizes, setSizes] = useState({ before: 0, after: 0 });
  /** True when the picture was small enough already and is handed back as it was. */
  const [kept, setKept] = useState(false);
  const [status, setStatus] = useState<TextKey | "">("");
  const [error, setError] = useState<TextKey | "">("");

  async function handleFile(file: File) {
    setError("");
    setResult(null);
    setStatus("status.shrinking");
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);

    try {
      const { result: shrunk, blob } = await shrinkFile(file);
      // Writing a small picture out again can make it bigger. Then the original is the better file.
      const keep = file.type.startsWith("image/") && blob.size >= file.size && file.size <= KERALA_EDISTRICT_LIMIT.maxKbPerPage * 1024;
      const chosen = keep ? file : blob;
      setKept(keep);
      setResult(keep ? { ...shrunk, fits: true } : shrunk);
      setSizes({ before: Math.ceil(file.size / 1024), after: Math.ceil(chosen.size / 1024) });
      setDownloadName(
        keep ? file.name : file.type === "application/pdf" ? "marga-shrunk.pdf" : "marga-shrunk.jpg"
      );
      setDownloadUrl(URL.createObjectURL(chosen));
      setStatus("");
    } catch (err) {
      setStatus("");
      setError(explain(err));
    }
  }

  function reset() {
    setResult(null);
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setDownloadUrl(null);
  }

  const largest = Math.max(sizes.before, sizes.after, 1);

  return (
    <PageFrame title={t("page.shrink_title")} back="/ask">
      <div className={s.main}>
        <p data-read>{t("page.shrink_text")}</p>

        {!result && (
          <FileDrop
            id="shrink-upload"
            accept="image/jpeg,image/png,application/pdf"
            busy={Boolean(status)}
            onFile={(file) => void handleFile(file)}
          />
        )}

        {status && <Working status={status} />}
        {error && <Problem error={error} />}

        {result && (
          <>
            <dl className={s.sizes}>
              {(["before", "after"] as const).map((when) => (
                <div key={when}>
                  <dt>{t(`label.${when}`)}</dt>
                  <dd>{sizes[when]} KB</dd>
                  <i aria-hidden="true" style={{ "--share": `${(sizes[when] / largest) * 100}%` } as React.CSSProperties} />
                </div>
              ))}
            </dl>
            <p className={s.verdict} data-fits={result.fits} role="status" data-read>
              <Icon name={result.fits ? "check" : "alert"} />
              <span>
                {t(kept ? "label.already_small" : result.fits ? "label.fits" : "label.not_fits")} {t("label.page_count", { pages: String(result.pages) })}
              </span>
            </p>
            {downloadUrl && (
              <div className="row actions">
                <a href={downloadUrl} download={downloadName} className="btn primary">
                  {t("button.download")}
                </a>
                <Button kind="secondary" icon="upload" onClick={reset}>
                  {t("button.another_file")}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      <VillageGround />
    </PageFrame>
  );
}
