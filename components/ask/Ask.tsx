"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { PageFrame } from "@/components/PageFrame";
import { PlanPath } from "@/components/plan/PlanPath";
import { WhatIf } from "@/components/plan/WhatIf";
import { ReadingCheck } from "@/components/samples/ReadingCheck";
import { SampleDocument } from "@/components/samples/SampleDocument";
import { useWords } from "@/components/words/WordsProvider";
import type { Journey, Paper, UserMessage } from "@/lib/agent";
import { shown, tap } from "@/lib/agent/messages";
import { pictureOf, readSample, type Reading } from "@/lib/agent/parts";
import { clearStart, readStart } from "@/lib/agent/start";
import { Answers } from "./Answers";
import { NewPlanDialog } from "./NewPlanDialog";
import { ReplyCard, Sunrise } from "./ReplyCard";
import { TalkBox } from "./TalkBox";
import { TopicArt } from "./TopicArt";
import { useMarga } from "./useMarga";
import s from "./Ask.module.css";

/** The ask page: one question at a time on the left, and the plan it builds on the right. */
export function Ask() {
  const { t } = useWords();
  const { now, busy, failed, canUndo, say, undo, startNew } = useMarga();
  const [waiting, setWaiting] = useState<{ reading: Reading; paper: Paper | null } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const aloud = useRef(false);

  const send = useCallback(
    (message: UserMessage, journey?: Journey) => {
      aloud.current = message.from === "spoken";
      setWaiting(null);
      return say(message, journey);
    },
    [say],
  );

  const openSample = useCallback(
    async (id: string, paper: Paper | null) => {
      const reading = await readSample(id);
      aloud.current = false;
      if (reading.readable) setWaiting({ reading, paper });
      else await send(shown(reading, paper)); // nothing could be read, so there is nothing to confirm
    },
    [send],
  );

  // A sample that was opened on another page, such as the proof page.
  const idle = now !== null && !busy;
  useEffect(() => {
    const start = idle ? readStart() : null;
    if (!start?.sample) return;
    clearStart();
    void openSample(start.sample, start.paper);
  }, [idle, openSample]);

  const journey = now?.journey ?? null;
  const service = journey?.service ?? null;
  const plan = journey?.plan ?? null;
  const paper = now && "paper" in now.need ? now.need.paper : null;
  const isUnsure = paper !== null && journey?.papers.some((one) => one.paper === paper && one.have === "not_sure");
  const picture = isUnsure ? pictureOf(paper) : null;

  return (
    <PageFrame>
      <div className={s.page} data-plan={plan !== null}>
        <div className={s.top}>
          <Button kind="quiet" icon="back" href="/">
            {t("button.back")}
          </Button>
          {service && (
            <Button kind="quiet" icon="plus" onClick={() => (plan ? setLeaving(true) : void startNew())}>
              {t("button.start_new")}
            </Button>
          )}
        </div>
        <div className={s.title}>
          {service && <TopicArt service={service} />}
          <h1 data-read>{service ? t(`service.${service}`) : t("page.ask_title")}</h1>
        </div>

        <div className={s.columns}>
          <div className={s.left}>
            {now ? (
              <ReplyCard
                now={now}
                busy={busy}
                aloud={aloud.current}
                picture={
                  picture && (
                    <div className={s.picture}>
                      <SampleDocument reading={picture} />
                    </div>
                  )
                }
                document={
                  waiting && (
                    <div className={s.words}>
                      <div>
                        <h2 data-read>{t("question.is_this_right")}</h2>
                        <p className={s.hint} data-read>
                          {t("hint.is_this_right")}
                        </p>
                      </div>
                      <ReadingCheck reading={waiting.reading} />
                      <div className="row actions">
                        <Button kind="primary" icon="check" onClick={() => void send(shown(waiting.reading, waiting.paper))} data-read>
                          {t("button.this_is_right")}
                        </Button>
                        <Button kind="secondary" icon="cross" onClick={() => setWaiting(null)} data-read>
                          {t("button.this_is_wrong")}
                        </Button>
                      </div>
                    </div>
                  )
                }
                onUndo={canUndo ? undo : null}
              >
                <Answers
                  now={now}
                  onSay={(message) => void send(message)}
                  onSample={(id) => void openSample(id, paper)}
                  onStartNew={() => void startNew(true)}
                />
              </ReplyCard>
            ) : (
              <section className={s.bubble}>
                <Sunrise busy />
                <p className={s.inside} role="status">
                  {t("label.thinking")}
                </p>
              </section>
            )}
            {failed && (
              <p className="field-error" role="alert">
                {t("error.went_wrong")}
              </p>
            )}
            <TalkBox busy={busy} onSay={(message) => void send(message)} />
          </div>

          {journey && plan && (
            <div className={s.right}>
              <PlanPath
                journey={{ ...journey, plan }}
                onHave={(item) => void send(tap("button.yes", item))}
                onChange={(item) => void send(tap("button.change", item))}
                onChangeDay={() =>
                  void send(tap("button.go_on"), {
                    ...journey,
                    facts: { ...journey.facts, submitOn: null },
                    questionsAsked: Math.max(0, journey.questionsAsked - 1),
                  })
                }
              />
              <WhatIf journey={{ ...journey, plan }} onSwitch={(whatIf) => void send(tap("button.go_on"), { ...journey, whatIf })} />
            </div>
          )}
        </div>
      </div>
      {leaving && (
        <NewPlanDialog
          onKeep={() => setLeaving(false)}
          onStart={() => {
            setLeaving(false);
            setWaiting(null);
            void startNew();
          }}
        />
      )}
    </PageFrame>
  );
}
