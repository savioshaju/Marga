"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { Milestone, Road } from "@/components/path/Path";
import p from "@/components/path/Path.module.css";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import { officeToApplyAt, type RuleRecord } from "@/lib/agent/parts";
import type { Journey, Paper } from "@/lib/agent/types";
import { countBack } from "@/lib/planner/lastSafeDay";
import { refOf } from "@/lib/planner/makePlan";
import type { Plan, PlanItem } from "@/lib/planner/types";
import type { CalendarEvent } from "@/lib/reminders/calendar";
import { AddToCalendar } from "./AddToCalendar";
import { DayStrip } from "./DayStrip";
import { OfficialPage } from "./OfficialPage";
import { PlanHeading } from "./PlanHeading";
import { roadFrom } from "./roadFrom";
import { SourceCards } from "./SourceCards";
import { StateMark } from "./StateMark";
import { useRules } from "./useRules";
import s from "./Plan.module.css";

type Props = {
  journey: Journey & { plan: Plan };
  /** The paper that the open question is about, if a question is open beside the plan. */
  asking?: Paper | null;
  /** They have this paper now, or want it checked. */
  onHave: (paper: Paper) => void;
  /** Asks about this paper again. */
  onChange: (paper: Paper) => void;
  onChangeDay: () => void;
};

/** The plan as a path: the paper to start first at the top, and the day everything is needed at the sunrise. */
export function PlanPath({ journey, asking, onHave, onChange, onChangeDay }: Props) {
  const { t } = useWords();
  const day = useDay();
  const rules = useRules(journey);
  const { plan, notice, facts } = journey;
  const done = plan.items.filter((item) => item.state === "ready").length;

  // The stones stand up once the plan is on the screen.
  const [up, setUp] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setUp(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const refs = (test: (rule: RuleRecord) => boolean) => rules.filter(test).map(refOf);
  const office = officeToApplyAt(plan.service, journey.place);
  const testRules = refs((rule) => rule.kind === "test_needed");

  const goalEvent: CalendarEvent = {
    uid: `goal-${plan.service}-${plan.neededBy}`,
    title: `${t(`service.${plan.service}`)} deadline (Marga)`,
    date: plan.neededBy,
    description: `${t(`needed_by.${plan.neededByWhy}`)}. ${t("page.safety")}`,
    location: office ?? t("label.college_office"),
    alarmDaysBefore: 2,
  };
  const allCalendarEvents: CalendarEvent[] = [
    ...plan.items
      .filter((item) => item.state !== "ready" && item.lastSafeDay !== null)
      .map((item) => ({
        uid: `paper-${plan.service}-${item.paper}-${item.lastSafeDay}`,
        title: `Apply: ${t(`paper.${item.paper}`)} (Marga)`,
        date: item.lastSafeDay!,
        description: [
          item.getFrom ? `Where: ${item.getFrom}` : null,
          item.link ? `Official page: ${item.link}` : null,
          item.needs.length > 0
            ? `Carry: ${item.needs.map((n) => t(`paper.${n}`)).join(", ")}`
            : null,
          item.rupees ? `Fee: Rs. ${item.rupees}` : null,
          t("page.safety"),
        ]
          .filter(Boolean)
          .join("\n"),
        location: item.getFrom,
        alarmDaysBefore: 2,
      })),
    goalEvent,
  ];
  const dayRules =
    plan.neededByWhy === "chosen_day"
      ? refs((rule) => rule.kind === "time_window")
      : [
          ...(notice ? [`notice:${plan.neededByWhy}`] : []),
          ...refs((rule) => rule.kind === "last_date" && rule.value.what === plan.neededByWhy && rule.value.notice === facts.noticeId),
        ];

  return (
    <section className={s.plan} aria-labelledby="plan-title">
      <PlanHeading done={done} total={plan.items.length} />

      {plan.whatIf.length > 0 && (
        <p className={s.warning} data-read>
          <Icon name="alert" />
          <span>{t("label.what_if_on")}</span>
        </p>
      )}
      {plan.opensOn && (
        <p className={s.warning} data-read>
          <Icon name="clock" />
          <span>{t("reply.opens_on", { date: day(plan.opensOn) })}</span>
        </p>
      )}
      {plan.service === "licence_renewal" && (
        <div className={s.test} data-needed={plan.testNeeded}>
          <Icon name="wheel" />
          <p data-read>
            {t("label.driving_test")}: <b>{t(plan.testNeeded ? "label.test_needed" : "label.test_not_needed")}</b>
          </p>
          <SourceCards sources={testRules} journey={journey} />
        </div>
      )}

      <div className={p.path} data-narrow="true">
        <ol>
          {plan.items.map((item, i) => (
            <li
              key={item.paper}
              className={p.stop}
              data-reached={up}
              aria-current={item.paper === asking ? "step" : undefined}
              style={{ viewTransitionName: `paper-${item.paper}`, "--i": i } as CSSProperties}
            >
              <Milestone number={i + 1} done={item.state === "ready"} />
              <Road to={roadFrom(i, plan.items.length)} />
              <Step item={item} isFirst={i === 0} isAsked={item.paper === asking} journey={journey} rules={rules} onHave={onHave} onChange={onChange} />
            </li>
          ))}
        </ol>
        <div
          className={p.stop}
          data-reached={up}
          data-done={done === plan.items.length}
          style={{ viewTransitionName: "plan-goal", "--i": plan.items.length } as CSSProperties}
        >
          <Logo className={s.sunrise} />
          <div className={s.goal}>
            <h3 data-read>{day(plan.neededBy)}</h3>
            <p data-read>{t(`needed_by.${plan.neededByWhy}`)}</p>
            <div className={s.actions}>
              <SourceCards sources={dayRules} journey={journey} />
              <AddToCalendar
                event={goalEvent}
                allEvents={allCalendarEvents}
                label="Add plan to calendar"
                filename={`marga-${plan.service}.ics`}
              />
              {plan.neededByWhy === "chosen_day" && (
                <Button kind="quiet" icon="undo" onClick={onChangeDay}>
                  {t("button.change")}
                </Button>
              )}
            </div>

            {/* The end of the path: where to go, what to carry there and what to come home with. */}
            <div className={s.apply}>
              <div data-read>
                <h4>
                  <Icon name="pin" />
                  <span>{t("label.where_apply")}</span>
                </h4>
                <p className={s.office}>
                  <span>{office ?? t("label.college_office")}</span>
                  {office && <span className={s.sample}>{t("label.sample")}</span>}
                </p>
              </div>
              <h4>
                <Icon name="file" />
                <span>{t("label.you_need")}</span>
              </h4>
              <ul className={s.carry}>
                {plan.items.map(({ paper, state }) => (
                  <li key={paper} data-ready={state === "ready"} data-read>
                    <Icon name={state === "ready" ? "check" : "question"} />
                    <span>{t(`paper.${paper}`)}</span>
                    {state === "ready" && <span className="hidden-text">: {t("state.ready")}</span>}
                  </li>
                ))}
              </ul>
              <p data-read>{t("label.receipt")}</p>
            </div>
            <p className={s.note} data-read>{t("label.not_submit")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

type StepProps = {
  item: PlanItem;
  isFirst: boolean;
  /** True while the open question is about this paper. */
  isAsked: boolean;
  journey: Journey & { plan: Plan };
  rules: RuleRecord[];
  onHave: (paper: Paper) => void;
  onChange: (paper: Paper) => void;
};

/** One paper: its state, the last safe day, how to get it and the official lines behind all of that. */
function Step({ item, isFirst, isAsked, journey, rules, onHave, onChange }: StepProps) {
  const { t } = useWords();
  const day = useDay();
  const [expanded, setExpanded] = useState(false);
  const { paper, state, lastSafeDay } = item;
  const check = journey.papers.find((answer) => answer.paper === paper)?.check;
  const office = rules.find((rule) => rule.kind === "working_days" && rule.value.paper === paper)?.office ?? null;
  const isReady = state === "ready";
  const isNext = isFirst && !isReady && state !== "not_asked";

  type Fact = [IconName, string, ReactNode];
  const facts: Fact[] = isReady
    ? []
    : [
        ...(item.getFrom ? [["pin", t("label.where"), item.getFrom] as Fact] : []),
        ...(item.workingDays > 0
          ? [["clock", t("label.how_long"), t("label.working_days", { days: String(item.workingDays) })] as Fact]
          : []),
        ...(item.needs.length > 0
          ? [["file", t("label.you_need"), item.needs.map((need) => t(`paper.${need}`)).join(", ")] as Fact]
          : []),
        ...(item.rupees ? [["rupee", t("label.fee"), t("label.rupees", { rupees: String(item.rupees) })] as Fact] : []),
      ];

  return (
    <div className={s.step} data-first={isNext} data-asked={isAsked} data-ready={isReady}>
      {isNext && <p className={s.first} data-read>{t("label.do_first")}</p>}
      <button
        type="button"
        className={`${s.name} ${s.stepToggle}`}
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
      >
        <h3 data-read>{t(`paper.${paper}`)}</h3>
        <StateMark state={state} />
        <Icon name="down" className={s.stepChevron} />
      </button>
      {expanded && (
        <>
          {state === "fix" && check && (
            <p className={s.reason} data-read>
              {check.reasons
                .map((reason) =>
                  reason === "expired" && check.expiresOn ? t("reply.ended_on", { date: day(check.expiresOn) }) : t(`fix.${reason}`),
                )
                .join(" ")}
            </p>
          )}
          {lastSafeDay && (
            <p className={s.safe} data-late={item.isLate} data-read>
              <span>{t("label.last_safe_day")}</span>
              <b key={lastSafeDay}><time dateTime={lastSafeDay}>{day(lastSafeDay)}</time></b>
              {item.isLate && <span className={s.late}>{t("label.too_late")}</span>}
            </p>
          )}
          {isFirst && office && item.workingDays > 0 && !isReady && lastSafeDay && (
            <DayStrip days={countBack(journey.plan.neededBy, item.workingDays, office)} />
          )}
          {facts.length > 0 && (
            <dl className={s.facts}>
              {facts.map(([icon, name, value]) => (
                <div key={name} data-read>
                  <dt>
                    <Icon name={icon} />
                    <span>{name}</span>
                  </dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className={s.actions}>
            <SourceCards sources={item.sources} journey={journey} />
            {!isReady && <OfficialPage link={item.link} kind="quiet" />}
            {!isReady && lastSafeDay && (
              <AddToCalendar
                event={{
                  uid: `paper-${journey.plan.service}-${paper}-${lastSafeDay}`,
                  title: `Apply: ${t(`paper.${paper}`)} (Marga)`,
                  date: lastSafeDay,
                  description: [
                    item.getFrom ? `Where: ${item.getFrom}` : null,
                    item.link ? `Official page: ${item.link}` : null,
                    item.needs.length > 0
                      ? `Carry: ${item.needs.map((n) => t(`paper.${n}`)).join(", ")}`
                      : null,
                    item.rupees ? `Fee: Rs. ${item.rupees}` : null,
                    t("page.safety"),
                  ]
                    .filter(Boolean)
                    .join("\n"),
                  location: item.getFrom,
                  alarmDaysBefore: 2,
                }}
                label="Calendar"
                filename={`marga-${paper}.ics`}
              />
            )}
            {(state === "missing" || state === "fix") && (
              <Button kind="outline" icon="check" onClick={() => onHave(paper)}>
                {t("button.have_it_now")}
                <span className="hidden-text">: {t(`paper.${paper}`)}</span>
              </Button>
            )}
            {state === "not_checked" && (
              <Button kind="outline" icon="file" onClick={() => onHave(paper)}>
                {t("button.check_now")}
                <span className="hidden-text">: {t(`paper.${paper}`)}</span>
              </Button>
            )}
            {isReady && (
              <Button kind="quiet" icon="undo" onClick={() => onChange(paper)}>
                {t("button.change")}
                <span className="hidden-text">: {t(`paper.${paper}`)}</span>
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
