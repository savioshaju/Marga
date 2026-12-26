"use client";

import { useSyncExternalStore } from "react";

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

export function setTextSize(size: TextSize) {
  document.documentElement.dataset.textSize = size;
  remember("marga.textSize", size);
}
