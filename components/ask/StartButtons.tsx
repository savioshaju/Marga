"use client";

import { Button } from "@/components/Button";
import { useWords } from "@/components/words/WordsProvider";
import { setStart } from "@/lib/agent/start";

/** Speak now and Take a photo, for the homepage. The next page opens the microphone or the camera. */
export function StartButtons() {
  const { t } = useWords();
  return (
    <div className="row actions">
      <Button kind="primary" icon="mic" href="/ask" prefetch onClick={() => setStart({ open: "microphone" })} data-read>
        {t("button.speak")}
      </Button>
      <Button kind="secondary" icon="camera" href="/upload" onClick={() => setStart({ open: "camera" })} data-read>
        {t("button.take_photo")}
      </Button>
    </div>
  );
}
