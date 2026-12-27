import { flushSync } from "react-dom";

/** Move shared elements with their content, or switch immediately when motion is reduced. */
export async function show(change: () => void): Promise<void> {
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // When the next change comes before this movement has begun, the browser gives this one up. That is fine.
    const transition = document.startViewTransition(() => flushSync(change));
    transition.ready.catch(() => {});
    // Accept the next action once the controls have changed, even while they are still moving.
    await transition.updateCallbackDone;
  } else {
    change();
  }
}
