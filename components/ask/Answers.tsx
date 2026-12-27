"use client";

import { useEffect } from "react";
import { Button } from "@/components/Button";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { warmOcr } from "@/lib/reading/ocr";
import type { TurnResult } from "@/lib/agent";
import { tap } from "@/lib/agent/messages";
import type { Service, UserMessage } from "@/lib/agent/types";
import { DateForm } from "./DateForm";
import { TopicArt } from "./TopicArt";
import s from "./Ask.module.css";

type Props = {
  now: TurnResult;
  onSay: (message: UserMessage) => void;
  /** Opens the ways to show the paper that Marga asked for. */
  onUpload: () => void;
  onStartNew: () => void;
};

const yesNo: Record<string, "check" | "cross" | "question"> = {
  "button.yes": "check",
  "button.no": "cross",
  "button.not_sure": "question",
};

/** Answers that are only a tap away. They come from the reply, so the agent decides, not the screen. */
export function Answers({ now, onSay, onUpload, onStartNew }: Props) {
  const { t } = useWords();
  const { reply, need } = now;
  const has = (button: string) => reply.buttons.includes(button);
  const paper = "paper" in need ? need.paper : null;
  const simple = reply.buttons.filter((button) => /^(button\.(yes|no|not_sure)|place\.|service\.)/.test(button));
  const canShow = has("button.take_photo") || has("button.try_sample");
  // Marga is asking to see a paper: the text reader is fetched now, not after the file is chosen.
  useEffect(() => {
    if (canShow) warmOcr();
  }, [canShow]);
  const others = ["button.type_dates", "button.check_later", "button.keep_old"].filter(has);
  const hasMore = canShow || others.length > 0 || has("button.go_on") || has("button.start_new");

  return (
    <>
      {has("button.send_date") && (
        <DateForm
          key={need.kind === "detail" ? need.ask : need.kind}
          suggest={need.kind === "detail" && need.ask === "submit_on"}
          onDay={(day) => onSay(tap("button.send_date", null, day))}
        />
      )}
      {(simple.length > 0 || hasMore) && (
        // Yes, no and not sure are three tiles of one size, with the sign above the word.
        <div className={`row actions ${!hasMore && simple.every((button) => yesNo[button]) ? s.yesNo : ""}`}>
          {simple.map((button) => (
            <Button key={button} kind="secondary" icon={yesNo[button]} onClick={() => onSay(tap(button, paper))} data-read>
              {button.startsWith("service.") ? (
                <span className={s.choice}>
                  <TopicArt service={button.slice("service.".length) as Service} />
                  {t(button as TextKey)}
                </span>
              ) : (
                t(button as TextKey)
              )}
            </Button>
          ))}
          {canShow && (
            <Button kind={has("button.send_date") ? "secondary" : "primary"} icon="upload" onClick={onUpload} data-read>
              {t("button.upload")}
            </Button>
          )}
          {has("button.go_on") && (
            <Button kind="primary" onClick={() => onSay(tap("button.go_on"))} data-read>
              {t("button.go_on")}
            </Button>
          )}
          {has("button.start_new") && (
            <Button kind="primary" onClick={onStartNew} data-read>
              {t("button.start_new")}
            </Button>
          )}
          {others.map((button) => (
            <Button key={button} kind="secondary" onClick={() => onSay(tap(button))} data-read>
              {t(button as TextKey)}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
