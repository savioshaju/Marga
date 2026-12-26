"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney, newJourney, saveJourney } from "@/lib/agent/journey";
import { clearStart } from "@/lib/agent/start";
import type { Service } from "@/lib/agent/types";
import { TopicArt } from "./TopicArt";
import s from "./Topics.module.css";

const topics = [
  { service: "income_certificate", colour: "mint" },
  { service: "licence_renewal", colour: "sand" },
  { service: "scholarship", colour: "sky" },
] as const;

/** Popular topics, for the homepage. A tap picks the service and opens /ask. */
export function Topics() {
  const { t, lang } = useWords();
  const router = useRouter();
  const [waiting, setWaiting] = useState<Service | null>(null);

  function begin(service: Service) {
    const journey = loadJourney();
    const keep = journey && (journey.service === null || journey.service === service);
    saveJourney({ ...(keep ? journey : newJourney(lang, journey)), service });
    clearStart();
  }

  // Marga keeps one plan for each person, so ask before a new topic replaces it.
  function open(event: MouseEvent, service: Service) {
    const journey = loadJourney();
    if (journey?.plan && journey.service !== service) {
      event.preventDefault();
      setWaiting(service);
    } else {
      begin(service);
    }
  }

  return (
    <section aria-labelledby="topics-title">
      <h2 id="topics-title" data-read>
        {t("page.topics")}
      </h2>
      <ul className={s.list}>
        {topics.map(({ service, colour }) => (
          <li key={service}>
            <Link href="/ask" prefetch className={`topic ${colour} ${s.tile}`} onClick={(event) => open(event, service)} data-read>
              <TopicArt service={service} />
              <span>{t(`service.${service}`)}</span>
              <Icon name="right" />
            </Link>
          </li>
        ))}
      </ul>
      {waiting && (
        <NewPlanDialog
          onKeep={() => setWaiting(null)}
          onStart={() => {
            begin(waiting);
            router.push("/ask");
          }}
        />
      )}
    </section>
  );
}

function NewPlanDialog({ onKeep, onStart }: { onKeep: () => void; onStart: () => void }) {
  const { t } = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);

  // showModal keeps the keyboard inside, closes on Escape and gives focus back to the tile afterwards.
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    keep.current!.focus(); // the choice that loses nothing
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="new-plan-title"
      onClose={(event) => {
        // In development React opens this twice, so a late close event can belong to the first time.
        if (!event.currentTarget.open) onKeep();
      }}
    >
      <h2 id="new-plan-title">{t("question.new_plan")}</h2>
      <div className="row actions">
        <Button kind="primary" onClick={onStart}>
          {t("button.start_new")}
        </Button>
        <Button ref={keep} kind="secondary" onClick={onKeep}>
          {t("button.keep_old")}
        </Button>
      </div>
    </dialog>
  );
}
