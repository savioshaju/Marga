"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { Icon } from "@/components/Icon";
import { SampleTile } from "@/components/samples/SampleTile";
import tiles from "@/components/samples/Samples.module.css";
import { useWords } from "@/components/words/WordsProvider";
import { samples, type DocType, type Paper } from "@/lib/agent/parts";
import { setStart } from "@/lib/agent/start";
import s from "./Ask.module.css";

type Props = {
  /** The kind of document Marga asked for. Without one, every sample is offered. */
  docType: DocType | null;
  paper: Paper | null;
  onSample: (id: string) => void;
  onClose: () => void;
};

/** Everything a person can show Marga: their own photo, once that page is in, or one of our samples. */
export function UploadDialog({ docType, paper, onSample, onClose }: Props) {
  const { t } = useWords();
  const id = useId();
  const wanted = samples.filter((sample) => sample.docType === docType);
  const dialog = useRef<HTMLDialogElement>(null);

  // showModal keeps the keyboard inside, closes on Escape and gives focus back to the opener afterwards.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`dialog ${s.sheet}`}
      aria-labelledby={id}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      onClose={(event) => {
        // In development React opens this twice, so a late close event can belong to the first time.
        if (!event.currentTarget.open) onClose();
      }}
    >
      <div className={s.sheetInside}>
        <header>
          <h2 id={id}>{t("button.upload")}</h2>
          <button type="button" className="btn quiet" onClick={onClose} aria-label={t("button.cancel")}>
            <Icon name="cross" />
          </button>
        </header>
        {hasPage("/upload") && (
          <Button kind="primary" icon="camera" href="/upload" onClick={() => setStart({ open: "camera", paper })}>
            {t("button.take_photo")}
          </Button>
        )}
        <div>
          <h3>{t("label.choose_sample")}</h3>
          <p className={s.hint}>{t("label.samples_invented")}</p>
        </div>
        <ul className={tiles.list}>
          {(wanted.length > 0 ? wanted : samples).map((sample) => (
            <li key={sample.id}>
              <SampleTile id={sample.id} onOpen={() => onSample(sample.id)} />
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
