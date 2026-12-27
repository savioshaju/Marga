import { flushSync } from "react-dom";

/** Lets everything glide to its new place. Without that, the new answer simply appears. */
export function show(change: () => void): void {
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // When the next change comes before this movement has begun, the browser gives this one up. That is fine.
    document.startViewTransition(() => flushSync(change)).ready.catch(() => {});
  } else {
    change();
  }
}
