"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { PlanOutline } from "@/components/plan/PlanOutline";
import { PlanPath } from "@/components/plan/PlanPath";
import { useRules } from "@/components/plan/useRules";
import { WhatIf } from "@/components/plan/WhatIf";
import { show } from "@/components/show";
import { useWords } from "@/components/words/WordsProvider";
import { Problem, Working } from "@/components/upload/parts";
import type { Journey, Paper, UserMessage } from "@/lib/agent";
import { shown, tap } from "@/lib/agent/messages";
import type { Need } from "@/lib/agent/nextNeed";
import { checkForm, readSample, type DocType, type Reading } from "@/lib/agent/parts";
import { isForm } from "@/lib/agent/scam";
import { clearStart, readStart } from "@/lib/agent/start";
import { todayInIndia } from "@/lib/planner/dates";
import { papersNeeded } from "@/lib/planner/makePlan";
import { Answers } from "./Answers";
import { IsThisRight } from "./IsThisRight";
import { Mark } from "./Mark";
import { NewPlanDialog } from "./NewPlanDialog";
import { Past } from "./Past";
import { Said } from "./Said";
import { Answer, Says } from "./Says";
import { TalkBox } from "./TalkBox";
import { TopicArt } from "./TopicArt";
import { UploadDialog } from "./UploadDialog";
import { useMarga } from "./useMarga";
import { Village } from "./Village";
import s from "./Ask.module.css";

/** The kind of document that would answer the open question. */
function wantedDocument(need: Need): DocType | null {
  if (need.kind === "document") return need.docType;
  if (need.kind === "show") return need.paper;
  return need.kind === "detail" && need.ask === "licence_expiry" ? "old_licence" : null;
}

type Waiting = { reading: Reading; paper: Paper | null; again: (() => Promise<Reading>) | null };
/** "Checking again" stays on the screen at least this long. */
const CHECK_AGAIN_MS = 1800;
type Upload = { docType: DocType | null; paper: Paper | null };

/** On a phone the two parts follow one another. Move keyboard focus along with the viewport. */
function jumpTo(id: "plan-title" | "conversation") {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

/** The ask page. It opens with one box in front of our village. Then it is a chat, beside the plan it builds. */
export function Ask() {
  const { t } = useWords();
  const { now, said, past, asking, busy, failed, canUndo, say, undo, startNew } = useMarga();
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [upload, setUpload] = useState<Upload | null>(null);
  // After "No": the paper is being read again, or could not be read and has to be uploaded once more.
  const [retry, setRetry] = useState<{ state: "reading" | "lost"; paper: Paper | null } | null>(null);
  const [sampleError, setSampleError] = useState<{ id: string; paper: Paper | null } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const from = useRef<UserMessage["from"] | null>(null); // how the last message came in

  const send = useCallback(
    async (message: UserMessage, journey?: Journey) => {
      setSampleError(null);
      from.current = message.from;
      const sent = await say(message, journey);
      if (sent) setWaiting(null);
      return sent;
    },
    [say],
  );

  const openReading = useCallback(
    async (reading: Reading, paper: Paper | null, again: (() => Promise<Reading>) | null) => {
      setSampleError(null);
      setUpload(null);
      setRetry(null);
      from.current = "file";
      // A form with signs of fraud is not read back for a Yes. Nothing on it will be used, so the warning comes at once.
      const warns = isForm(reading.docType) && (await checkForm(reading)).result === "warning";
      if (reading.readable && !warns) await show(() => setWaiting({ reading, paper, again }));
      else await send(shown(reading, paper));
    },
    [send],
  );

  const openSample = useCallback(
    async (id: string, paper: Paper | null) => {
      setSampleError(null);
      setUpload(null);
      try {
        const reading = await readSample(id);
        await openReading(reading, paper, () => readSample(id));
      } catch {
        setSampleError({ id, paper });
      }
    },
    [openReading],
  );

  // A sample that was opened on another page, such as the proof page.
  const idle = now !== null && !busy;
  useEffect(() => {
    const start = idle ? readStart() : null;
    if (!start?.sample) return;
    clearStart();
    void openSample(start.sample, start.paper);
  }, [idle, openSample]);

  /** The first "No" has the paper read again, with more care. The second asks for a new upload. */
  async function wrong({ paper, again }: Waiting) {
    if (!again) {
      await show(() => {
        setWaiting(null);
        setRetry({ state: "lost", paper });
      });
      return;
    }
    await show(() => {
      setWaiting(null);
      setRetry({ state: "reading", paper });
    });
    // A sample is read at once. The wait lets the person see that it was checked again.
    const [reading] = await Promise.all([again().catch(() => null), new Promise((done) => setTimeout(done, CHECK_AGAIN_MS))]);
    if (reading?.readable) await openReading(reading, paper, null);
    else await show(() => setRetry({ state: "lost", paper }));
  }

  const journey = now?.journey ?? null;
  const service = journey?.service ?? null;
  const plan = journey?.plan ?? null;
  const planned = useMemo(() => journey && plan ? { ...journey, plan } : null, [journey, plan]);
  const paper = now && "paper" in now.need ? now.need.paper : null;
  // The village stays until the first message. Then the page is a chat.
  const isStart = !waiting && !said && !asking && (!now || now.need.kind === "service");

  // The road ahead shows from the first answer on, and turns into the plan once a day is known.
  const rules = useRules(service && !plan ? journey : null);
  const ahead = journey && service && !plan ? papersNeeded(journey, rules, todayInIndia()) : [];

  // After "Start a new plan" the button is gone, so the keyboard and the screen reader go to the first question.
  const hello = useRef<HTMLHeadingElement>(null);
  const wasTalking = useRef(false);
  useEffect(() => {
    if (isStart && wasTalking.current) hello.current?.focus({ preventScroll: true });
    wasTalking.current = !isStart;
  }, [isStart]);

  // The check of a paper takes the place of the chat, so the keyboard and the screen reader go to its question.
  const check = useRef<HTMLDivElement>(null);
  useEffect(() => {
    check.current?.querySelector<HTMLElement>("h2")?.focus();
  }, [waiting]);

  // A message just sent, and the dots under it, are brought into view.
  const dots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asking) dots.current?.scrollIntoView({ block: "nearest" });
  }, [asking]);

  /** At a desk the typing goes on, so the keyboard stays in the box. */
  const isTyping = () => from.current === "typed" && matchMedia("(pointer: fine)").matches;

  return (
    <PageFrame>
      <div
        className={s.page}
        data-state={isStart ? "start" : "talk"}
        data-scene={isStart}
        data-plan={plan !== null || ahead.length > 0}
      >
        <div className={s.top}>
          {isStart ? (
            <Button kind="quiet" icon="back" href="/">
              {t("button.back")}
            </Button>
          ) : (
            <Button
              kind="quiet"
              icon="back"
              disabled={busy}
              onClick={() => {
                setWaiting(null);
                setUpload(null);
                setSampleError(null);
                setLeaving(false);
                void startNew();
              }}
            >
              {t("button.back")}
            </Button>
          )}
          {!isStart && (
            <div className={s.title}>
              {service && <TopicArt service={service} />}
              <h1 data-read>{service ? t(`service.${service}`) : t("page.ask_title")}</h1>
            </div>
          )}
          {!isStart && service && (
            <Button kind="quiet" icon="plus" disabled={busy} onClick={() => (plan ? setLeaving(true) : void startNew())}>
              {t("button.start_new")}
            </Button>
          )}
        </div>

        {/* A paper is checked away from the chat. The chat comes back with "Yes". */}
        {(waiting || retry) && (
          <div ref={check} className={s.check}>
            {waiting ? (
              <IsThisRight
                reading={waiting.reading}
                checked={!waiting.again}
                onYes={() => void send(shown(waiting.reading, waiting.paper))}
                onNo={() => void wrong(waiting)}
              />
            ) : retry!.state === "reading" ? (
              <Working status="status.reading_again" />
            ) : (
              <>
                <Problem error="error.cannot_detect" />
                <div className="row actions">
                  <Button
                    kind="primary"
                    icon="upload"
                    onClick={() => setUpload({ docType: null, paper: retry!.paper })}
                  >
                    {t("button.upload_again")}
                  </Button>
                  <Button kind="secondary" icon="cross" onClick={() => void show(() => setRetry(null))}>
                    {t("button.cancel")}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        <div className={s.columns} hidden={Boolean(waiting || retry)}>
          <div className={s.left}>
            {isStart ? (
              <div key="hello" className={s.hello}>
                <h1 ref={hello} tabIndex={-1} data-read>
                  {t("question.what_do_you_need")}
                </h1>
                <p data-read>{t("hint.what_do_you_need")}</p>
              </div>
            ) : (
              // The head of the chat window says who is talking.
              <header key="head" className={s.chatHead}>
                <Mark busy={busy} />
                <div>
                  <p className={s.chatName}>Marga</p>
                  <p className={s.chatStatus}>{t(busy ? "label.thinking" : "hint.chat")}</p>
                </div>
              </header>
            )}
            {!isStart && now && (
              <div key="log" className={s.log}>
                {past.map((turn) => (
                  <Past key={turn.id} turn={turn} />
                ))}
                <div className={s.thread} id="conversation" tabIndex={-1}>
                  {said && <Said said={said} onChange={!canUndo || asking ? null : () => void undo()} />}
                  <Says
                    about={now}
                    isReply={said !== null || (from.current === "button" && !plan)}
                    keepKeyboard={isTyping()}
                    aloud={from.current === "spoken"}
                    busy={busy}
                  >
                    <Answer now={now!}>
                      <Answers
                        now={now!}
                        onSay={(message) => void send(message)}
                        onUpload={() => setUpload({ docType: wantedDocument(now!.need), paper })}
                        onStartNew={() => void startNew(true)}
                      />
                    </Answer>
                  </Says>
                  {plan && (
                    <button className={`btn ${s.jump}`} type="button" onClick={() => jumpTo("plan-title")}>
                      <span>{t("label.plan")}</span>
                      <span>
                        {t("label.ready_count", {
                          done: String(plan.items.filter((item) => item.state === "ready").length),
                          all: String(plan.items.length),
                        })}
                      </span>
                      <Icon name="down" />
                    </button>
                  )}
                </div>
                {/* What was just sent shows at once, with dots while Marga answers. */}
                {asking && (
                  <>
                    <Said said={asking} onChange={null} />
                    <div ref={dots} className={s.typing} role="status">
                      <Mark />
                      <span aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <b className="hidden-text">{t("label.thinking")}</b>
                    </div>
                  </>
                )}
              </div>
            )}
            <div key="dock" className={s.dock}>
              {isStart && <Village />}
              <TalkBox
                busy={busy}
                examples={isStart}
                chat={!isStart}
                onSay={send}
                onUpload={() => setUpload({ docType: null, paper: null })}
              />
              {(failed || sampleError) && (
                <div className={s.failure}>
                  <p className="field-error" role="alert">{t("error.went_wrong")}</p>
                  {sampleError && (
                    <Button kind="outline" onClick={() => void openSample(sampleError.id, sampleError.paper)}>
                      {t("button.retry")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {journey && ahead.length > 0 && (
            <div className={s.right}>
              <PlanOutline papers={ahead} journey={journey} asking={paper} />
            </div>
          )}
          {planned && (
            <div className={s.right}>
              <PlanPath
                journey={planned}
                asking={paper}
                onHave={(item) => void send(tap("button.yes", item))}
                onChange={(item) => void send(tap("button.change", item))}
                onChangeDay={() =>
                  void send(tap("button.go_on"), {
                    ...planned,
                    facts: { ...planned.facts, submitOn: null },
                    questionsAsked: Math.max(0, planned.questionsAsked - 1),
                  })
                }
              />
              <WhatIf journey={planned} onSwitch={(whatIf) => void send(tap("button.go_on"), { ...planned, whatIf })} />
              <button className={`btn ${s.jump}`} type="button" onClick={() => jumpTo("conversation")}>
                <span>{t("page.ask_title")}</span>
                <Icon name="down" />
              </button>
            </div>
          )}
        </div>
      </div>
      {upload && (
        <UploadDialog
          docType={upload.docType}
          paper={upload.paper}
          onSample={(id) => void openSample(id, upload.paper)}
          onReading={(reading, again) => void openReading(reading, upload.paper, again)}
          onClose={() => void show(() => setUpload(null))}
        />
      )}
      {leaving && (
        <NewPlanDialog
          onKeep={() => void show(() => setLeaving(false))}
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
