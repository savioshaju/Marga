"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import {listen,type Listening} from "../../../lib/voice";
import Link from "next/link";
import { Icon, Wordmark } from "../../../components/Artwork";
import { useLanguage } from "../../../components/LanguageProvider";
import { languages, type Lang } from "../../../lib/language";
import { resolveLanguage } from "../../../lib/language/detect";
import { useTransliteration } from "../../../lib/language/useTransliteration";
import { useReader } from "../../../lib/voice/useReader";

export default function LanguagePage() {
  const { lang, setLang, size, setSize, t } = useLanguage();
  const reader = useReader(lang);
  const mic=useRef<Listening|null>(null);
  const [listening,setListening]=useState(false);
  const [micError,setMicError]=useState("");
  useEffect(()=>()=>{mic.current?.cancel();mic.current=null},[lang]);
  async function dictate() {
    if(mic.current) return mic.current.stop();
    reader.stop();
    setMicError("");
    const session=listen(lang,edit);
    mic.current=session;
    setListening(true);
    try {
      const words=await session.words;
      if(words && session===mic.current) edit(words);
    } catch(error) {
      setMicError(t(error instanceof Error && error.message==="not-allowed"?"error.microphone_blocked":"error.cannot_listen"));
    } finally {
      if(mic.current===session) mic.current=null;
      setListening(false);
    }
  }
  const { state, voice, active } = reader;
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? t("label.sample");
  const [override, setOverride] = useState<Lang | "auto">("auto");
  const [previous, setPrevious] = useState<Lang | null>(null);
  const {lang:inputLang, source, roman} = useMemo(
    () => resolveLanguage(text, draft === null ? null : previous, override), [text, draft, previous, override]);
  const preview = useTransliteration(text, inputLang);
  const blocked = state === "starting" || preview.pending || (preview.visible && !preview.value.trim());
  const needsChoice = !!text.trim() && !inputLang;
  const langNames = useMemo(() => new Intl.DisplayNames([lang], {type:"language"}), [lang]);
  const romanName = inputLang === "ml" ? "Manglish" : inputLang === "hi" ? "Hinglish"
    : inputLang === "ta" ? "Tanglish" : null;
  const [empty, setEmpty] = useState(false);
  const paused = state === "paused";
  const [lastReadPage, setLastReadPage] = useState(false);
  const playbackLabel = state === "starting" ? t("label.starting")
    : paused ? t("button.resume") : t("button.pause");
  const status = state === "idle" || state === "failed" ? "ready" : state;
  const problem = state === "failed" ? t("error.failed") : null;

  function edit(value: string | null) {
    reader.stop();
    setEmpty(false);
    if (!value?.trim()) setOverride("auto");
    setDraft(value);
  }

  function nextMessage(reset: boolean) {
    setPrevious(reset ? null : inputLang);
    edit("");
    preview.clear();
    reader.clearReplay();
    document.getElementById("passage")?.focus();
  }

  function play(page: boolean) {
    if (active) return reader.toggle();
    if (blocked) return;
    if (!text.trim() && !page) {
      setEmpty(true);
      document.getElementById("passage")?.focus();
      return;
    }
    if (!page && needsChoice) {
      document.getElementById("input-language")?.focus();
      return;
    }
    setLastReadPage(page);
    if (!page && draft !== null) setPrevious(inputLang);
    reader.play(page ? [t("label.title"), t("label.subtitle"), t("label.text"),
      preview.value, t("label.voice"), t("label.rate"), t("button.play")].join("\n") : preview.value,
      page ? lang : inputLang ?? lang);
  }

  return <>
    <header>
      <Wordmark/>
      <div className="toolbar">
        <button disabled={blocked} onClick={() => play(true)}>
          <Icon name={state === "playing" ? "pause" : paused ? "play" : "speaker"}/>
          {active ? playbackLabel : t("button.read_aloud")}
        </button>
        <label className="picker">
          <b aria-hidden="true">Aa</b> {t("button.text_size")} <Icon name="down"/>
          <select aria-label={t("button.text_size")} value={size}
            onChange={e => setSize(Number(e.target.value))}>
            {[100,125,150].map(n => <option key={n} value={n}>{n}%</option>)}
          </select>
        </label>
        <label className="picker language">
          <Icon name="globe"/>{languages[lang].ownName}<Icon name="down"/>
          <select aria-label={t("label.language")} value={lang} onChange={e => {
            reader.stop();
            setLang(e.target.value as Lang);
          }}>
            {Object.values(languages).map(l => <option key={l.lang} lang={l.lang} value={l.lang}>
              {l.ownName}
            </option>)}
          </select>
        </label>
      </div>
    </header>
    <main>
      <h1>{t("label.title")}</h1>
      <p className="intro">{t("label.subtitle")}</p>
      <Link href="/test/sources" lang="en" style={{color:"var(--teal)",fontSize:"1rem"}}>Find government sources →</Link>
      <div className="row">
        <Link href="/form-help">{t("button.form_help")}</Link>
        <button id="dictate" onClick={dictate}>{listening?t("button.stop"):t("button.speak")}</button>
      </div>
      {listening && <p role="status">{t("label.listening")}</p>}
      {micError && <p role="alert">{micError}</p>}
      <div className="row">
        <button type="button" className="reset" onClick={()=>{edit(t("question.which_state"));setOverride(lang)}}>{t("question.which_state")}</button>
        <label htmlFor="passage">{t("label.text")}</label>
        <button className="reset" onClick={() => edit(null)}>
          <Icon name="reset"/>{t("button.reset")}
        </button>
      </div>
      <textarea id="passage" rows={4} value={text} onFocus={reader.prepare}
        lang={inputLang ?? "und"}
        onChange={e => { edit(e.target.value); reader.prepare(); }}
        aria-invalid={empty} aria-describedby={empty ? "empty" : undefined}/>
      {empty && <p role="alert" id="empty">{t("error.empty")}</p>}
      <div className={needsChoice ? "detection unsure" : "detection"}>
        <div aria-live="polite" aria-atomic="true" id="language-result">
          <span>{t(source === "manual" ? "label.reading_language" :
            source === "context" ? "label.context" :
            source === "detected" ? "label.detected" : "label.text_language")}</span>
          <strong>{inputLang ? langNames.of(inputLang) : t("label.choose")}</strong>
          {roman &&
            <span>{romanName ? romanName + " · " : ""}{t("label.roman")}</span>}
        </div>
        <select id="input-language" aria-label={t("label.text_language")}
          aria-describedby="language-result" value={override}
          onChange={e => { reader.stop(); setOverride(e.target.value as Lang | "auto"); }}>
          <option value="auto">{t("label.auto")}</option>
          {Object.values(languages).map(l =>
            <option key={l.lang} lang={l.lang} value={l.lang}>{l.ownName}</option>)}
        </select>
      </div>
      {preview.visible && <div className="preview">
        <label htmlFor="preview">{t("label.preview")}</label>
        <div aria-live="polite">{preview.pending && t("label.converting")}</div>
        {preview.failed && <div className="row">
          <p role="alert">{t("error.convert")}</p>
          <button className="reset" onClick={preview.retry}>{t("button.retry")}</button>
        </div>}
        <textarea id="preview" lang={inputLang ?? "und"} rows={2} value={preview.value}
          disabled={preview.pending} onChange={e => { reader.stop(); preview.edit(e.target.value); }}/>
      </div>}
      <div className="fields">
        <label>{t("label.voice")}
          <select value={voice.speaker}
            onChange={e => reader.setSelected(e.target.value)}>
            {reader.available.map(v => <option key={v.speaker} value={v.speaker}>
              {v.name} · {t("label.local")}
            </option>)}
          </select>
        </label>
        <label>{t("label.rate")}
          <select value={reader.rate} onChange={e => reader.setRate(Number(e.target.value))}>
            <option value="0.75">{t("label.slow")} · 0.75×</option>
            <option value="1">{t("label.normal")} · 1×</option>
            <option value="1.25">{t("label.fast")} · 1.25×</option>
          </select>
        </label>
      </div>
      <div className="player">
        <div className="actions">
          <button className="primary" disabled={blocked}
            onClick={() => play(false)}>
            <Icon name={state === "playing" ? "pause" : "play"}/>
            {active ? playbackLabel : t("button.play")}
          </button>
          {active && <button onClick={() => reader.stop()}><Icon name="stop"/>{t("button.stop")}</button>}
        </div>
        <div role="status" className={problem ? "problem" : "status"}>
          {problem || <>
            <span className={state === "playing" ? "wave playing" : "wave"} aria-hidden="true">
              {[10,19,27,15,23,13,7].map((h,i) =>
                <i key={i} style={{height:h,animationDelay:(i * -0.19)+"s"}}/>)}
            </span>
            {t(state === "starting" ? "label.preparing" : `label.${status}`)}
          </>}
        </div>
        {problem &&
          <button onClick={() => play(lastReadPage)}><Icon name="reset"/>{t("button.retry")}</button>}
      </div>
      <div className="row conversation">
        <button id="next-message" disabled={draft === null || !inputLang || !text.trim()}
          onClick={() => nextMessage(false)}>{t("button.next_message")} →</button>
        {previous && <span>{t("label.previous")} · {langNames.of(previous)}</span>}
        <button id="new-conversation" className="reset" onClick={() => nextMessage(true)}>
          <Icon name="reset"/>{t("button.new_conversation")}
        </button>
      </div>
    </main>
  </>;
}
