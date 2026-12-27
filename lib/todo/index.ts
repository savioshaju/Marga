"use client";

// The to-do lists. They are kept on this device, one set for each account, and no server ever sees them.
// The person adds a plan to them. That list is then brought up to date when its plan changes.

import { useSyncExternalStore } from "react";
import type { Paper, Service } from "@/lib/agent/parts/types";
import type { Journey } from "@/lib/agent/types";
import { todayInIndia } from "@/lib/planner/dates";

export type Task = {
  id: string;
  /** What the person typed. A task from Marga has none until it is edited, so its words follow the language. */
  title: string | null;
  kind: "paper" | "submit" | "own";
  paper: Paper | null;
  date: string | null;
  /** From Marga: the rules behind the date. */
  sources: string[];
  /** From Marga: the paper is already in hand. */
  ready: boolean;
  /** What the person ticked. Null means they have not, and `ready` decides. */
  ticked: boolean | null;
  /** The person changed the words or the date, so the plan leaves them alone. */
  edited?: boolean;
};

export type TodoList = {
  id: string;
  /** Null for a list from a plan that was never renamed: it is called after its service. */
  name: string | null;
  service: Service | null;
  /** The plan the list came from, for its official lines. */
  journey: Journey | null;
  tasks: Task[];
  /** Tasks from the plan that the person removed. */
  removed: string[];
  archived: boolean;
};

export type Saved = { lists: TodoList[] };

const EMPTY: Saved = { lists: [] };
const CHANGED = "marga:lists";

// Lists under the older name "marga.lists." were made without being asked for, so they are not read.
/** People who share a phone must not see each other's lists, so each account has its own key. */
function storageKey(): string {
  try {
    const account = JSON.parse(localStorage.getItem("marga.account") ?? "null");
    return `marga.todo.${account?.uid ?? "guest"}`;
  } catch {
    return "marga.todo.guest";
  }
}

let last: { raw: string | null; saved: Saved } = { raw: null, saved: EMPTY };
/** Set when the device will not store anything, so the lists still work until the page closes. */
let unsaved: string | null = null;

function read(): Saved {
  let raw = unsaved;
  try {
    raw ??= localStorage.getItem(storageKey());
  } catch {
    // Storage is blocked.
  }
  if (raw !== last.raw) {
    let saved = EMPTY;
    try {
      const parsed = JSON.parse(raw ?? "null") as Saved | null;
      if (parsed && Array.isArray(parsed.lists)) saved = { lists: parsed.lists };
    } catch {
      // A broken copy is left behind.
    }
    last = { raw, saved };
  }
  return last.saved;
}

function write(saved: Saved): void {
  const raw = JSON.stringify(saved);
  try {
    localStorage.setItem(storageKey(), raw);
    unsaved = null;
  } catch {
    unsaved = raw;
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(tell: () => void) {
  window.addEventListener(CHANGED, tell);
  window.addEventListener("storage", tell);
  window.addEventListener("marga:account-change", tell);
  return () => {
    window.removeEventListener(CHANGED, tell);
    window.removeEventListener("storage", tell);
    window.removeEventListener("marga:account-change", tell);
  };
}

export function useLists(): Saved {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const isDone = (task: Task) => task.ticked ?? task.ready;

/** The unfinished tasks of all lists that are not archived. */
export const openCount = (lists: TodoList[]) =>
  lists.filter((list) => !list.archived).reduce((sum, list) => sum + list.tasks.filter((task) => !isDone(task)).length, 0);

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function change(id: string, how: (list: TodoList) => TodoList): void {
  const saved = read();
  write({ ...saved, lists: saved.lists.map((list) => (list.id === id ? how(list) : list)) });
}

/** A paper the service needs, known before there is a plan with days in it. */
export type Ahead = { paper: Paper; ready: boolean };

export const listIdOf = (journey: Journey) => `${journey.id}-${journey.service}`;

function build(journey: Journey, service: Service, ahead: Ahead[], id: string, old?: TodoList): TodoList {
  const task = (paper: Paper, ready: boolean, date: string | null, sources: string[]): Task => ({
    id: `paper-${paper}`,
    title: null,
    kind: "paper",
    paper,
    date: ready ? null : date,
    sources,
    ready,
    ticked: null,
  });
  const fromPlan: Task[] = journey.plan
    ? [
        ...journey.plan.items.map((item) => task(item.paper, item.state === "ready", item.lastSafeDay, item.sources)),
        { id: "submit", title: null, kind: "submit", paper: null, date: journey.plan.submitOn, sources: [], ready: false, ticked: null },
      ]
    : ahead.map((item) => task(item.paper, item.ready, null, []));
  const tasks = [
    ...fromPlan
      .filter((task) => !old?.removed.includes(task.id))
      .map((task) => {
        const before = old?.tasks.find((other) => other.id === task.id);
        if (!before) return task;
        return before.edited
          ? { ...task, ticked: before.ticked, edited: true, title: before.title, date: before.date }
          : { ...task, ticked: before.ticked };
      }),
    ...(old?.tasks.filter((task) => task.kind === "own") ?? []),
  ];

  return {
    id,
    name: old?.name ?? null,
    service,
    journey,
    tasks,
    removed: old?.removed ?? [],
    archived: old?.archived ?? false,
  };
}

/** Every list made from this plan: the person may have added it more than once. */
const isOfPlan = (list: TodoList, journey: Journey) => list.id === listIdOf(journey) || list.id.startsWith(`${listIdOf(journey)}#`);

/** Brings the lists of a plan up to date. Every other list, and what the person did in these, stays. */
export function keepList(journey: Journey | null, ahead: Ahead[] = []): void {
  if (!journey?.service || (!journey.plan && ahead.length === 0)) return;
  const { service } = journey;
  const saved = read();
  let changed = false;
  const lists = saved.lists.map((old) => {
    if (!isOfPlan(old, journey)) return old;
    const list = build(journey, service, ahead, old.id, old);
    if (JSON.stringify({ ...old, journey: null }) === JSON.stringify({ ...list, journey: null })) return old;
    changed = true;
    return list;
  });
  if (changed) write({ ...saved, lists });
}

/** A new list from the plan, each time it is asked for. No list is ever written over. */
export function addPlan(journey: Journey, ahead: Ahead[]): string | null {
  if (!journey.service || (!journey.plan && ahead.length === 0)) return null;
  const saved = read();
  const taken = saved.lists.some((list) => list.id === listIdOf(journey));
  const id = taken ? `${listIdOf(journey)}#${newId()}` : listIdOf(journey);
  write({ ...saved, lists: [...saved.lists, build(journey, journey.service, ahead, id)] });
  return id;
}

export const renameList = (id: string, name: string) => change(id, (list) => ({ ...list, name }));
export const archiveList = (id: string, archived: boolean) => change(id, (list) => ({ ...list, archived }));

export function deleteList(id: string): void {
  write({ lists: read().lists.filter((list) => list.id !== id) });
}

export function addTask(listId: string, title: string, date: string | null): string {
  const id = newId();
  change(listId, (list) => ({
    ...list,
    tasks: [...list.tasks, { id, title, kind: "own", paper: null, date, sources: [], ready: false, ticked: null }],
  }));
  return id;
}

const changeTask = (listId: string, taskId: string, how: (task: Task) => Task) =>
  change(listId, (list) => ({ ...list, tasks: list.tasks.map((task) => (task.id === taskId ? how(task) : task)) }));

export const tickTask = (listId: string, taskId: string, done: boolean) =>
  changeTask(listId, taskId, (task) => ({ ...task, ticked: done }));

/** A null title leaves a task from Marga in the words of the chosen language. */
export const editTask = (listId: string, taskId: string, title: string | null, date: string | null) =>
  changeTask(listId, taskId, (task) => ({ ...task, title, date, edited: true }));

export function removeTask(listId: string, taskId: string): void {
  change(listId, (list) => ({
    ...list,
    tasks: list.tasks.filter((task) => task.id !== taskId),
    removed: [...list.removed, taskId],
  }));
}

/** The earliest day first, tasks without a day after them. A tick never moves a task from under the finger. */
export function byUrgency(a: Task, b: Task): number {
  return (a.date ?? "9999").localeCompare(b.date ?? "9999");
}

export const isLate = (task: Task) => !isDone(task) && task.date !== null && task.date < todayInIndia();
