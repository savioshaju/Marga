import { flushSync } from "react-dom";

/** Lets everything glide to its new place. Without that, the new answer simply appears. */
export function show(change: () => void): void {
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.startViewTransition(() => flushSync(change));
  } else {
    change();
  }
}
