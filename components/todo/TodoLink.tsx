"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney } from "@/lib/agent/journey";
import { keepList, openCount, useLists } from "@/lib/todo";
import s from "./Todo.module.css";

/** The way to the lists, in the header, with the number of tasks still to do. */
export function TodoLink() {
  const { t } = useWords();
  const here = usePathname() === "/todo";
  const count = openCount(useLists().lists);

  // A plan that was made before the lists existed gets its list too.
  useEffect(() => keepList(loadJourney()), []);

  return (
    <Link href="/todo" className={s.link} aria-current={here ? "page" : undefined}>
      <Icon name="todo" />
      <span>{t("todo.nav")}</span>
      {count > 0 && (
        // A new number is a new element, so it pops.
        <b key={count} className={s.badge}>
          {count}
        </b>
      )}
    </Link>
  );
}
