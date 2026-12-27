"use client";

import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { SampleTile } from "@/components/samples/SampleTile";
import samples from "@/components/samples/Samples.module.css";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import type { TurnResult } from "@/lib/agent";
import { tap } from "@/lib/agent/messages";
import type { Need } from "@/lib/agent/nextNeed";
import { samples as allSamples, type DocType } from "@/lib/agent/parts";
import { setStart } from "@/lib/agent/start";
import type { Service, UserMessage } from "@/lib/agent/types";
import { DateForm } from "./DateForm";
import { TopicArt } from "./TopicArt";
import { topics } from "./Topics";
import art from "./Topics.module.css";
import s from "./Ask.module.css";

type Props = {
  now: TurnResult;
  onSay: (message: UserMessage) => void;
  /** Opens one sample document, for the paper that Marga asked about. */
  onSample: (id: string) => void;
  onStartNew: () => void;
};

/** The kind of document that would answer the open question. */
function wantedDocument(need: Need): DocType | null {
  if (need.kind === "document") return need.docType;
  if (need.kind === "show") return need.paper;
  return need.kind === "detail" && need.ask === "licence_expiry" ? "old_licence" : null;
}

const yesNo: Record<string, "check" | "cross" | "question"> = {
  "button.yes": "check",
  "button.no": "cross",
  "button.not_sure": "question",
};

/** Everything a person can tap to answer. The buttons come from the reply, so the agent decides, not the screen. */
export function Answers({ now, onSay, onSample, onStartNew }: Props) {
  const { t } = useWords();
  const { reply, need } = now;
  const has = (button: string) => reply.buttons.includes(button);
  const docType = wantedDocument(need);
  const paper = "paper" in need ? need.paper : null;
  const canUpload = has("button.take_photo");
  const groups: ReactNode[] = [];

  if (reply.buttons.some((button) => button.startsWith("service."))) {
    groups.push(
      <ul className={s.topics}>
        {topics
          .filter(({ service }) => has(`service.${service}`))
          .map(({ service, colour }) => (
            <li key={service}>
              <button type="button" className={`topic ${colour} ${art.tile}`} onClick={() => onSay(tap(`service.${service}`))} data-read>
                <TopicArt service={service as Service} />
                <span>{t(`service.${service}`)}</span>
                <Icon name="right" />
              </button>
            </li>
          ))}
      </ul>,
    );
  }
  if (has("button.send_date")) {
    const isSubmitDay = need.kind === "detail" && need.ask === "submit_on";
    groups.push(<DateForm suggest={isSubmitDay} onDay={(day) => onSay(tap("button.send_date", null, day))} />);
  }

  const simple = reply.buttons.filter((button) => /^(button\.(yes|no|not_sure)|place\.)/.test(button));
  if (simple.length > 0) {
    groups.push(
      <div className={s.choices}>
        {simple.map((button) => (
          <Button key={button} kind="secondary" icon={yesNo[button]} onClick={() => onSay(tap(button, paper))} data-read>
            {t(button as TextKey)}
          </Button>
        ))}
      </div>,
    );
  }

  if (docType && (canUpload || has("button.try_sample"))) {
    groups.push(
      <>
        {canUpload && (
          <div className="row actions">
            <Button
              kind={has("button.send_date") ? "secondary" : "primary"}
              icon="camera"
              href="/upload"
              onClick={() => setStart({ open: "camera", paper })}
              data-read
            >
              {t("button.take_photo")}
            </Button>
          </div>
        )}
        {has("button.try_sample") && (
          <div>
            <p className={s.or} data-read>
              {t("label.choose_sample")}
            </p>
            <ul className={samples.list}>
              {allSamples
                .filter((sample) => sample.docType === docType)
                .map(({ id }) => (
                  <li key={id}>
                    <SampleTile id={id} onOpen={() => onSample(id)} />
                  </li>
                ))}
            </ul>
          </div>
        )}
      </>,
    );
  }

  const others = [
    has("button.type_dates") && (
      <Button kind="secondary" onClick={() => onSay(tap("button.type_dates"))} data-read>
        {t("button.type_dates")}
      </Button>
    ),
    has("button.check_later") && (
      <Button kind="secondary" onClick={() => onSay(tap("button.check_later"))} data-read>
        {t("button.check_later")}
      </Button>
    ),
    has("button.go_on") && (
      <Button kind="primary" onClick={() => onSay(tap("button.go_on"))} data-read>
        {t("button.go_on")}
      </Button>
    ),
    has("button.start_new") && (
      <Button kind="primary" onClick={onStartNew} data-read>
        {t("button.start_new")}
      </Button>
    ),
    has("button.keep_old") && (
      <Button kind="secondary" onClick={() => onSay(tap("button.keep_old"))} data-read>
        {t("button.keep_old")}
      </Button>
    ),
  ].filter(Boolean);
  if (others.length > 0) {
    groups.push(
      <div className="row actions">
        {others.map((button, i) => (
          <Fragment key={i}>{button}</Fragment>
        ))}
      </div>,
    );
  }

  return groups.map((group, i) => <Fragment key={i}>{group}</Fragment>);
}
