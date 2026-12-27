"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import type { TextKey } from "@/components/words/files";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney } from "@/lib/agent/journey";
import { todayInIndia } from "@/lib/planner/dates";
import { downloadIcsFile } from "@/lib/reminders/calendar";
import type { Service } from "@/lib/agent/parts/types";
import {
  addTask,
  archiveList,
  byUrgency,
  deleteList,
  editTask,
  isDone,
  isLate,
  keepList,
  openCount,
  removeTask,
  renameList,
  tickTask,
  useLists,
  type Task,
  type TodoList,
} from "@/lib/todo";
import s from "./Todo.module.css";

// The official lines bring all the rules with them. They load only when a task has a date to explain.
const SourceCards = dynamic(() => import("@/components/plan/SourceCards").then((file) => file.SourceCards), { ssr: false });

const serviceIcons: Record<Service, IconName> = { scholarship: "cap", licence_renewal: "idcard", income_certificate: "file" };
const iconOf = (list: TodoList): IconName => (list.service ? serviceIcons[list.service] : "folder");

const ALL = "all";
/** How long a list takes to fold away before it moves to the archive. */
const FOLD_MS = 260;

/** A day written short, as on a calendar. */
function useShortDay() {
  const { lang } = useWords();
  const day = useDay();
  return (date: string) =>
    lang === "en"
      ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
          new Date(`${date}T00:00:00Z`),
        )
      : day(date, false);
}

/** What a task is called: the person's own words, or ours in the chosen language. */
function useTitle() {
  const { t } = useWords();
  return (task: Task) =>
    task.title ??
    (task.kind === "submit" ? t("todo.submit") : t("todo.get", { paper: t(`paper.${task.paper}` as TextKey) }));
}

/** Only an open task with a day that has not passed can still be reminded of. */
const canRemind = (task: Task) => !isDone(task) && task.date !== null && task.date >= todayInIndia();

/** Puts tasks in the person's own calendar, which then reminds them two days before each day. */
function useRemind() {
  const titleOf = useTitle();
  return (rows: { list: TodoList; task: Task }[]) =>
    downloadIcsFile(
      "marga-reminders.ics",
      rows.map(({ list, task }) => ({
        uid: `${list.id}-${task.id}`,
        title: titleOf(task),
        date: task.date!,
        description: "Marga",
        alarmDaysBefore: 2,
      })),
    );
}

/** One line of words, for the name of a list. */
function NameForm({ first, onSave, onCancel }: { first: string; onSave: (name: string) => void; onCancel: () => void }) {
  const { t } = useWords();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (name) onSave(name);
  }
  return (
    <form className={s.form} onSubmit={save} onKeyDown={(event) => event.key === "Escape" && onCancel()}>
      <label>
        <span>{t("todo.name")}</span>
        <input name="name" defaultValue={first} maxLength={60} required autoFocus autoComplete="off" />
      </label>
      <div className={s.formActions}>
        <Button kind="primary" icon="check" type="submit">
          {t("todo.save")}
        </Button>
        <Button kind="quiet" onClick={onCancel}>
          {t("button.cancel")}
        </Button>
      </div>
    </form>
  );
}

function TaskForm({ task, onSave, onCancel }: {
  task: { title: string; date: string | null };
  onSave: (title: string, date: string | null) => void;
  onCancel: () => void;
}) {
  const { t } = useWords();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    if (title) onSave(title, String(data.get("date")) || null);
  }
  return (
    <form className={s.form} onSubmit={save} onKeyDown={(event) => event.key === "Escape" && onCancel()}>
      <label>
        <span>{t("todo.task_name")}</span>
        <input name="title" defaultValue={task.title} maxLength={120} required autoFocus autoComplete="off" />
      </label>
      <label className={s.dateField}>
        <span>{t("todo.task_date")}</span>
        <input name="date" type="date" defaultValue={task.date ?? ""} />
      </label>
      <div className={s.formActions}>
        <Button kind="primary" icon="check" type="submit">
          {t("todo.save")}
        </Button>
        <Button kind="quiet" onClick={onCancel}>
          {t("button.cancel")}
        </Button>
      </div>
    </form>
  );
}

type RowProps = {
  list: TodoList;
  task: Task;
  first: boolean;
  showList: string | null;
  added: boolean;
  onRemind: () => void;
};

function TaskRow({ list, task, first, showList, added, onRemind }: RowProps) {
  const { t } = useWords();
  const short = useShortDay();
  const [editing, setEditing] = useState(false);
  const done = isDone(task);
  const title = useTitle()(task);
  const date = task.date
    ? task.kind === "paper"
      ? `${t("label.last_safe_day")}: ${short(task.date)}`
      : t("todo.by", { date: short(task.date) })
    : null;

  if (editing) {
    return (
      <li className={s.task}>
        <TaskForm
          task={{ title, date: task.date }}
          onSave={(name, day) => {
            editTask(list.id, task.id, name, day);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className={s.task} data-done={done} data-first={first} data-added={added}>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={title}
        className={s.box}
        onClick={() => tickTask(list.id, task.id, !done)}
      >
        <Icon name="check" />
      </button>
      <div className={s.what}>
        {showList && <span className={s.from}>{showList}</span>}
        {first && <span className={s.first}>{t("todo.first")}</span>}
        <p className={s.name} data-read>
          {title}
        </p>
        {date && (
          <p className={s.date} data-late={isLate(task)} data-read>
            <Icon name="calendar" />
            {date}
          </p>
        )}
        {!done && task.sources.length > 0 && list.journey && (
          <SourceCards sources={task.sources} journey={list.journey} label={t("todo.why")} />
        )}
      </div>
      <div className={s.acts}>
        {first && (
          <Button kind="primary" icon="check" onClick={() => tickTask(list.id, task.id, true)}>
            {t("todo.mark_done")}
          </Button>
        )}
        {done && (
          <Button kind="quiet" icon="undo" onClick={() => tickTask(list.id, task.id, false)}>
            {t("todo.undo")}
          </Button>
        )}
        {canRemind(task) && (
          <button type="button" className={s.small} aria-label={`${t("button.remind_me")}: ${title}`} title={t("button.remind_me")} onClick={onRemind}>
            <Icon name="bell" />
          </button>
        )}
        <button type="button" className={s.small} aria-label={`${t("todo.edit")}: ${title}`} title={t("todo.edit")} onClick={() => setEditing(true)}>
          <Icon name="pencil" />
        </button>
        <button type="button" className={s.small} aria-label={`${t("todo.remove")}: ${title}`} title={t("todo.remove")} onClick={() => removeTask(list.id, task.id)}>
          <Icon name="trash" />
        </button>
      </div>
    </li>
  );
}

function Progress({ done, all }: { done: number; all: number }) {
  return (
    <span className={s.bar} aria-hidden="true">
      <i style={{ width: `${all ? (done / all) * 100 : 0}%` }} />
    </span>
  );
}

/** The birds of our village, over the list's picture: their places in the flock, in rem, and their size. */
const birds = [
  { x: 6.6, y: 0.9, size: 2.5 },
  { x: 4.3, y: 0, size: 2.1 },
  { x: 3.7, y: 2.3, size: 2.2 },
  { x: 1.4, y: -0.1, size: 1.8 },
  { x: 0.6, y: 3.2, size: 1.9 },
];

function Birds() {
  return (
    <span className={s.air} aria-hidden="true">
      <span className={s.flock}>
        {birds.map(({ x, y, size }, i) => (
          <span key={x} className={s.bird} style={{ left: `${x}rem`, top: `${y}rem`, width: `${size}rem`, "--late": `${i * -0.83}s` } as CSSProperties}>
            <img src="/art/bird.svg" alt="" width={500} height={17} />
          </span>
        ))}
      </span>
      <i className={s.fog} />
    </span>
  );
}

/** Every list of the person, one at a time, or all their tasks together. */
export function Todo() {
  const { t } = useWords();
  const { lists } = useLists();
  const [chosen, setChosen] = useState<string | null>(null);
  const [form, setForm] = useState<"rename" | "task" | "delete" | null>(null);
  const [added, setAdded] = useState<string | null>(null); // the task just added opens into its place
  const [leaving, setLeaving] = useState<string | null>(null);
  const [reminded, setReminded] = useState(false);
  const remind = useRemind();

  // The plan beside the chat links to its own list.
  useEffect(() => {
    keepList(loadJourney());
    const asked = new URLSearchParams(window.location.search).get("list");
    if (asked) setChosen(asked);
  }, []);

  const active = lists.filter((list) => !list.archived);
  const archived = lists.filter((list) => list.archived);
  // Two lists with the same name are told apart by a number.
  const names = new Map<string, string>();
  const seen = new Map<string, number>();
  for (const list of lists) {
    const name = list.name ?? t(`service.${list.service}` as TextKey);
    const times = (seen.get(name) ?? 0) + 1;
    seen.set(name, times);
    names.set(list.id, times > 1 ? `${name} - ${times}` : name);
  }

  // The newest list is shown until another is chosen.
  const current = chosen === ALL ? null : (lists.find((list) => list.id === chosen) ?? active.at(-1) ?? null);
  const showAll = chosen === ALL || (!current && active.length > 0);

  function remindOf(of: { list: TodoList; task: Task }[]) {
    remind(of);
    setReminded(true);
  }

  function choose(id: string) {
    setChosen(id);
    setReminded(false);
    setForm(null);
    setAdded(null);
  }

  function fold(id: string) {
    setLeaving(id);
    setForm(null);
    setTimeout(() => {
      archiveList(id, true);
      setLeaving(null);
      setChosen(null);
    }, FOLD_MS);
  }

  const rows = showAll
    ? active.flatMap((list) => list.tasks.map((task) => ({ list, task }))).sort((a, b) => byUrgency(a.task, b.task))
    : current
      ? current.tasks.map((task) => ({ list: current, task }))
      : [];
  const done = rows.filter(({ task }) => isDone(task)).length;
  const firstId = rows.find(({ task }) => !isDone(task));
  const finished = rows.length > 0 && done === rows.length;
  const toRemind = rows.filter(({ task }) => canRemind(task));

  // Back and the heading stand over the lists, so the chosen list starts at the top of the page.
  const intro = (
    <div className={s.head}>
      <Button kind="quiet" icon="back" href="/ask">
        {t("button.back")}
      </Button>
      <h1 data-read>{t("todo.title")}</h1>
    </div>
  );

  return (
    <PageFrame>
      <div className={s.page}>
        {lists.length === 0 && intro}

        {lists.length === 0 ? (
          <div className={s.empty}>
            <Icon name="todo" />
            <p data-read>{t("todo.empty")}</p>
            <Button kind="primary" icon="mic" href="/ask">
              {t("page.ask_title")}
            </Button>
          </div>
        ) : (
          <div className={s.columns}>
            {intro}
            <nav className={s.side} aria-label={t("todo.title")}>
              <div className={s.lists}>
                <button type="button" className={s.entry} aria-current={showAll} onClick={() => choose(ALL)}>
                  <Icon name="list" />
                  <span>{t("todo.all")}</span>
                  <small>{t("todo.left", { count: String(openCount(lists)) })}</small>
                </button>
                {active.map((list) => {
                  const ready = list.tasks.filter(isDone).length;
                  return (
                    <button
                      key={list.id}
                      type="button"
                      className={s.entry}
                      aria-current={current?.id === list.id && !showAll}
                      data-leaving={leaving === list.id}
                      onClick={() => choose(list.id)}
                    >
                      <Icon name={iconOf(list)} />
                      <span>{names.get(list.id)}</span>
                      <em>{t("todo.done_of", { done: String(ready), all: String(list.tasks.length) })}</em>
                      <Progress done={ready} all={list.tasks.length} />
                    </button>
                  );
                })}
              </div>
              {archived.length > 0 && (
                <details className={s.archived}>
                  <summary>
                    <Icon name="down" />
                    {t("todo.archived")} ({archived.length})
                  </summary>
                  <ul>
                    {archived.map((list) => (
                      <li key={list.id}>
                        <button type="button" className={s.entry} aria-current={current?.id === list.id} onClick={() => choose(list.id)}>
                          <Icon name={iconOf(list)} />
                          <span>{names.get(list.id)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </nav>

            {/* On a phone the lists are one drop-down. */}
            <label className={s.pick}>
              <span>{t("todo.choose")}</span>
              <select value={showAll ? ALL : (current?.id ?? ALL)} onChange={(event) => choose(event.target.value)}>
                <option value={ALL}>{`${t("todo.all")} · ${t("todo.left", { count: String(openCount(lists)) })}`}</option>
                {active.map((list) => (
                  <option key={list.id} value={list.id}>
                    {`${names.get(list.id)} · ${t("todo.done_of", { done: String(list.tasks.filter(isDone).length), all: String(list.tasks.length) })}`}
                  </option>
                ))}
                {archived.map((list) => (
                  <option key={list.id} value={list.id}>
                    {`${t("todo.archived")}: ${names.get(list.id)}`}
                  </option>
                ))}
              </select>
            </label>

            {/* A new key for each list, so one list fades into the next. */}
            <section key={showAll ? ALL : current?.id} className={s.panel} data-leaving={leaving === current?.id}>
              <header className={s.banner} data-finished={finished}>
                <div>
                  <h2 data-read>{showAll ? t("todo.all") : names.get(current!.id)}</h2>
                  <p className={s.count}>
                    <span>{t("todo.done_of", { done: String(done), all: String(rows.length) })}</span>
                    <Progress done={done} all={rows.length} />
                    <span>{finished ? t("todo.finished") : t("todo.left", { count: String(rows.length - done) })}</span>
                  </p>
                </div>
                <picture className={s.art}>
                  <source srcSet="/art/village-sm.avif" type="image/avif" />
                  <img src="/art/village-sm.webp" alt="" />
                </picture>
                <Birds />
                {finished && <span className={s.sunrise} aria-hidden="true" />}
              </header>

              {current && !showAll && (
                <div className={s.listActions}>
                  {current.archived ? (
                    <Button kind="quiet" icon="undo" onClick={() => archiveList(current.id, false)}>
                      {t("todo.restore")}
                    </Button>
                  ) : (
                    <>
                      <Button kind="quiet" icon="pencil" onClick={() => setForm("rename")}>
                        {t("todo.rename")}
                      </Button>
                      <Button kind="quiet" icon="archive" onClick={() => fold(current.id)}>
                        {t("todo.archive")}
                      </Button>
                    </>
                  )}
                  <Button kind="quiet" icon="trash" onClick={() => setForm("delete")}>
                    {t("todo.delete")}
                  </Button>
                </div>
              )}
              {form === "rename" && current && (
                <NameForm
                  first={names.get(current.id)!}
                  onSave={(name) => {
                    renameList(current.id, name);
                    setForm(null);
                  }}
                  onCancel={() => setForm(null)}
                />
              )}
              {form === "delete" && current && (
                <div className={s.confirm} role="alertdialog" aria-label={t("todo.delete_sure")}>
                  <p>{t("todo.delete_sure")}</p>
                  <Button
                    kind="primary"
                    icon="trash"
                    onClick={() => {
                      deleteList(current.id);
                      choose(ALL);
                      setChosen(null);
                    }}
                  >
                    {t("todo.delete")}
                  </Button>
                  <Button kind="quiet" onClick={() => setForm(null)}>
                    {t("button.cancel")}
                  </Button>
                </div>
              )}

              <div className={s.tasks}>
                <div className={s.tasksHead}>
                  <h3>{t("todo.tasks")}</h3>
                  <div className={s.headActs}>
                    {toRemind.length > 0 && (
                      <Button kind="outline" icon="bell" onClick={() => remindOf(toRemind)}>
                        {t("button.remind_me")}
                      </Button>
                    )}
                    {current && !showAll && !current.archived && (
                      <Button kind="quiet" icon="plus" onClick={() => setForm("task")}>
                        {t("todo.add_task")}
                      </Button>
                    )}
                  </div>
                </div>
                {reminded && (
                  <p className={s.reminded} role="status">
                    <Icon name="bell" />
                    {t("todo.reminded")}
                  </p>
                )}
                {form === "task" && current && (
                  <TaskForm
                    task={{ title: "", date: null }}
                    onSave={(title, date) => {
                      setAdded(addTask(current.id, title, date));
                      setForm(null);
                    }}
                    onCancel={() => setForm(null)}
                  />
                )}
                {rows.length === 0 ? (
                  <p className={s.none}>{t("todo.no_tasks")}</p>
                ) : (
                  <ul>
                    {rows.map(({ list, task }) => (
                      <TaskRow
                        key={`${list.id}-${task.id}`}
                        list={list}
                        task={task}
                        first={task === firstId?.task}
                        showList={showAll ? names.get(list.id)! : null}
                        added={added === task.id}
                        onRemind={() => remindOf([{ list, task }])}
                      />
                    ))}
                  </ul>
                )}
              </div>
              {toRemind.length > 0 && (
                <p className={s.byMessage}>
                  <Button kind="quiet" icon="bell" href="/reminders">
                    {t("remind.by_message")}
                  </Button>
                </p>
              )}
              <p className={s.note}>
                <Icon name="alert" />
                {t("todo.note")}
              </p>
            </section>
          </div>
        )}
      </div>
    </PageFrame>
  );
}
