"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "./index";
import { planTransliteration } from "./transliterate";

type Plan = NonNullable<ReturnType<typeof planTransliteration>>;

export function useTransliteration(text: string, lang: Lang | null) {
  const [attempt, retry] = useState(0);
  const plan = useMemo(() => planTransliteration(text, lang), [text, lang, attempt]);
  const [result, setResult] = useState<{plan:Plan; value:string | null} | null>(null);
  const worker = useRef<Worker | null>(null);
  const seq = useRef(0);
  useEffect(() => () => {
    worker.current?.terminate();
    worker.current = null;
  }, []);

  useEffect(() => {
    if (!plan?.words.length) return;
    const id = ++seq.current;
    const fail = () => {
      if (id !== seq.current) return;
      clearTimeout(watchdog);
      worker.current?.terminate();
      worker.current = null;
      setResult({plan, value:null});
    };
    const watchdog = setTimeout(fail, 30000 + 1000 * plan.words.length);
    const timer = setTimeout(() => {
      try {
        const w = worker.current ??= new Worker("/transliterate.mjs", {type:"module"});
        w.onerror = w.onmessageerror = fail;
        w.onmessage = ({data}) => {
          if (data.id !== id || id !== seq.current) return;
          if (data.error || data.output?.length !== plan.words.length) return fail();
          clearTimeout(watchdog);
          setResult({plan, value:plan.render(data.output)});
        };
        w.postMessage({id, lang:plan.lang, words:plan.words});
      } catch { fail(); }
    }, 200);
    return () => {
      clearTimeout(timer);
      clearTimeout(watchdog);
      if (worker.current) {
        worker.current.onmessage = worker.current.onerror = worker.current.onmessageerror = null;
      }
      worker.current?.postMessage({id:++seq.current});
    };
  }, [plan]);

  // Plan identity prevents stale output or corrections from a previous draft.
  const value = !plan ? text : result?.plan === plan ? result.value
    : plan.words.length ? undefined : plan.render([]);
  return {
    visible:!!plan, value:value ?? "", pending:value === undefined, failed:value === null,
    edit: (value:string) => { if (plan) setResult({plan,value}); },
    clear: () => setResult(null),
    retry: () => retry(n=>n+1),
  };
}
