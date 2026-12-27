"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useWords } from "@/components/words/WordsProvider";
import s from "./Ask.module.css";

type Props = { full: boolean; onFull: (full: boolean) => void };

/** The plan's share of the width while it shows. The same as in the styles. */
const PLAN_SHARE = 0.4;

/** The bar between the chat and the plan. Slide it, or press it, to widen the chat over the plan and back. */
export function SlideBar({ full, onFull }: Props) {
  const { t } = useWords();
  const drag = useRef<{ from: number; plan: number } | null>(null);
  const slid = useRef(false); // a slide ends with a click, which must not switch the chat back
  const name = t(full ? "button.show_plan" : "button.widen_chat");

  /** How wide the plan would be with the bar under the pointer. */
  function planAt(bar: HTMLElement, x: number) {
    const row = bar.parentElement!.getBoundingClientRect();
    const usual = (row.width - bar.offsetWidth) * PLAN_SHARE;
    return { width: Math.min(usual, Math.max(0, row.right - x - bar.offsetWidth / 2)), usual };
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { from: event.clientX, plan: 0 };
    slid.current = false;
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current || (!slid.current && Math.abs(event.clientX - drag.current.from) < 6)) return;
    slid.current = true;
    const row = event.currentTarget.parentElement!;
    drag.current.plan = planAt(event.currentTarget, event.clientX).width;
    row.dataset.dragging = "true";
    row.style.setProperty("--plan", `${drag.current.plan}px`);
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    const done = drag.current;
    drag.current = null;
    if (!done || !slid.current) return;
    const bar = event.currentTarget;
    const { usual } = planAt(bar, event.clientX);
    delete bar.parentElement!.dataset.dragging;
    bar.parentElement!.style.removeProperty("--plan");
    // Past the middle of the plan the chat takes its place. Short of that the plan comes back.
    onFull(done.plan < usual / 2);
  }

  function arrows(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    onFull(event.key === "ArrowRight");
  }

  return (
    <button
      type="button"
      className={s.slide}
      aria-label={name}
      aria-pressed={full}
      title={name}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={arrows}
      onClick={() => (slid.current ? (slid.current = false) : onFull(!full))}
    >
      <span aria-hidden="true">{name}</span>
    </button>
  );
}
