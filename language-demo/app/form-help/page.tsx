"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {useLanguage} from "../../components/LanguageProvider";
import {languages,type Lang} from "../../lib/language";
import {forms,fieldHelp} from "../../lib/form-help";
import {useReader} from "../../lib/voice/useReader";
import styles from "./page.module.css";

export default function FormGuide(){
  const {lang,setLang,t}=useLanguage();
  const reader=useReader(lang);
  const [index,choose]=useState(0);
  const [selected,select]=useState(0);
  const [help,show]=useState<Awaited<ReturnType<typeof fieldHelp>>>(null);
  const form=forms[index],field=form.fields[selected];
  useEffect(()=>{
    let current=true;
    show(null);
    fieldHelp(form.form,field.name,lang).then(value=>{if(current) show(value)});
    return ()=>{current=false};
  },[form,field,lang]);
  return <>
    <header>
      <Link href="/test/language">← {t("label.title")}</Link>
      <select aria-label={t("label.language")} value={lang} onChange={e=>setLang(e.target.value as Lang)}>
        {Object.values(languages).map(l=><option key={l.lang} value={l.lang}>{l.ownName}</option>)}
      </select>
    </header>
    <main className={styles.main}>
      <h1>{t("button.form_help")}</h1>
      <div className="row">
        {forms.map((f,i)=><button key={f.form} aria-pressed={index===i} onClick={()=>{
          reader.stop();choose(i);select(0);
        }}>{i===0?t("paper.form_2"):t("label.sample_badge")+" · தமிழ்"}</button>)}
      </div>
      <section aria-live="polite" className={styles.note}>
        {help && <>
          {help.card.isSample && <b>{t("label.sample_badge")} · SAMPLE</b>}
          <h2 lang={form.formLang}>{help.field.label}</h2>
          <p>{help.text}</p>
          <blockquote lang={form.formLang}>{help.card.officialLine}</blockquote>
          {!help.card.isSample && <a href={help.card.url!} target="_blank" rel="noreferrer">
            {t("button.open_official_page")} ↗ · {help.card.lastChecked}
          </a>}
          <button disabled={reader.state==="starting"} onClick={()=>reader.active?reader.stop():reader.play(help.text)}>
            {reader.active?t("button.stop"):t("button.read_aloud")}
          </button>
          {reader.state==="failed" && <p role="alert">{t("error.failed")}</p>}
        </>}
      </section>
      <div className={styles.fields} lang={form.formLang}>
        {form.fields.map((f,i)=><button key={f.source} data-field={f.name}
          aria-pressed={i===selected} onClick={()=>{reader.stop();select(i)}}>{f.label}</button>)}
      </div>
    </main>
  </>;
}
