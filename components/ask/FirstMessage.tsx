"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/Card";
import { NotReady } from "@/components/NotReady";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney } from "@/lib/agent/journey";
import { readStart } from "@/lib/agent/start";
import type { Service } from "@/lib/agent/types";

/** Stands in for the ask page until the agent is built. It shows that the question or topic from the landing page arrives. */
export function FirstMessage() {
  const { t } = useWords();
  const [question, setQuestion] = useState<string | null>(null);
  const [service, setService] = useState<Service | null>(null);

  useEffect(() => {
    const start = readStart();
    setQuestion(start?.message?.text ?? null);
    if (!start) setService(loadJourney()?.service ?? null);
  }, []);

  const words = question ?? (service && t(`service.${service}`));
  return (
    <NotReady>
      {words && (
        <Card style={{ marginBottom: "1.5rem" }}>
          <p style={{ color: "var(--soft)", fontSize: "1rem", fontWeight: 600 }}>{t("label.your_question")}</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{words}</p>
        </Card>
      )}
    </NotReady>
  );
}
