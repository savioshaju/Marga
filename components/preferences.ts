"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export type Theme = "light" | "dark";
export type TextSize = "normal" | "large" | "largest";

// The choices live on <html>, where the stylesheet reads them. React only listens for changes.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is blocked. The choice still holds until the page closes.
  }
  listeners.forEach((listener) => listener());
}

const readTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const readTextSize = (): TextSize => (document.documentElement.dataset.textSize as TextSize) ?? "normal";

export const useTheme = () => useSyncExternalStore(subscribe, readTheme, () => "light" as const);
export const useTextSize = () => useSyncExternalStore(subscribe, readTextSize, () => "normal" as const);

let settling: number | undefined;

export function setTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.add("theme-changing");
  root.dataset.theme = theme;
  clearTimeout(settling);
  settling = window.setTimeout(() => root.classList.remove("theme-changing"), 450);

  // Match the phone's own top bar to the page.
  const paper = getComputedStyle(root).getPropertyValue("--paper").trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", paper));
  remember("marga.theme", theme);
}

/** Night or day spreads out in a circle from the switch that was pressed. Where that cannot be done, the colours glide. */
export function switchTheme(theme: Theme, from: Element) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return setTheme(theme);
  const root = document.documentElement;
  const { left, top, width, height } = from.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add("theme-reveal");
  const change = document.startViewTransition(() => flushSync(() => setTheme(theme)));
  change.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 550, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {}); // the browser skipped the animation: the theme has changed all the same
  change.finished.finally(() => root.classList.remove("theme-reveal"));
}

export function setTextSize(size: TextSize) {
  document.documentElement.dataset.textSize = size;
  remember("marga.textSize", size);
}
