"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { useWords } from "@/components/words/WordsProvider";
import s from "./Reminders.module.css";

export function StopReminders({ code }: { code: string }) {
  const { t } = useWords();
  const [state, setState] = useState<"ask" | "busy" | "stopped" | "wrong">("ask");

  async function stop() {
    setState("busy");
    try {
      const response = await fetch("/api/reminders/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stopCode: code, paper: null }),
      });
      setState(response.ok ? "stopped" : "wrong");
    } catch {
      setState("wrong");
    }
  }

  return (
    <PageFrame>
      <div className={s.page}>
        <h1 data-read>{t("remind.stop_all")}</h1>
        {state === "stopped" || state === "wrong" ? (
          <p className={s.said} data-wrong={state === "wrong"} role="status">
            <Icon name={state === "wrong" ? "alert" : "check"} />
            {t(state === "wrong" ? "error.went_wrong" : "remind.stopped")}
          </p>
        ) : null}
        {state !== "stopped" && (
          <section className={s.card}>
            <div className={s.buttons}>
              <Button kind="primary" icon="stop" onClick={stop} disabled={state === "busy"}>
                {t("remind.stop_all")}
              </Button>
            </div>
          </section>
        )}
      </div>
    </PageFrame>
  );
}
