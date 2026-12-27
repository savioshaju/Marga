"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import type { Journey, Paper } from "@/lib/agent/types";
import { stateOf } from "@/lib/planner/makePlan";
import { addPlan, keepList, useLists, type Ahead } from "@/lib/todo";
import s from "./Todo.module.css";

/** Under the plan beside the chat: each press makes a to-do list from the plan. */
export function PlanToTodo({ journey, papers }: { journey: Journey; papers: Paper[] }) {
  const { t } = useWords();
  const { lists } = useLists();
  const [made, setMade] = useState<string | null>(null);
  const [resting, setResting] = useState(false); // a double press must not make two lists

  // Before a day is chosen there is no plan yet, only the papers ahead. They can be added too.
  const ahead: Ahead[] = papers.map((paper) => ({
    paper,
    ready: stateOf(journey.papers.find((answer) => answer.paper === paper)) === "ready",
  }));
  const written = JSON.stringify(ahead);
  useEffect(() => keepList(journey, JSON.parse(written) as Ahead[]), [journey, written]);

  function add() {
    setMade(addPlan(journey, ahead));
    setResting(true);
    setTimeout(() => setResting(false), 1500);
  }

  return (
    <div className={s.toTodo}>
      <Button kind="primary" icon="plus" onClick={add} disabled={resting}>
        {t("todo.save_list")}
      </Button>
      <span role="status">
        {made && lists.some((list) => list.id === made) && (
          <Link className={s.added} href={`/todo?list=${encodeURIComponent(made)}`}>
            <Icon name="check" />
            {t("todo.added")}
          </Link>
        )}
      </span>
    </div>
  );
}
