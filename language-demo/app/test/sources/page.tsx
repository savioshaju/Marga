"use client";

import {wantsUpdate,nextStep,needsCertificateState} from "../../../lib/sources/updates";
import {unknown} from "../../../lib/sources/messages";
import {useRef,useState} from "react";
import Link from "next/link";
import {Wordmark} from "../../../components/Artwork";
import {useLanguage} from "../../../components/LanguageProvider";
import {languages,type Lang} from "../../../lib/language";
import {localize,topicName} from "../../../lib/sources/localize";
import {stateReply,mentionedPlaces} from "../../../lib/sources/places";
import {translatedLine} from "../../../lib/sources";
import {localAnswer} from "../../../lib/sources/local";
import {findRefusal} from "../../../lib/refusals";
import {useReader} from "../../../lib/voice/useReader";
import type {Service} from "../../../lib/sources/retrieve";
import type {answerQuestion} from "../../../lib/sources/rag";
type Result = Awaited<ReturnType<typeof answerQuestion>>;
import records from "../../../lib/sources/services.json";
import suggestions from "./suggestions.json";
import styles from "./sources.module.css";

const labels = {
  en:["Find government sources","Ask about licences, passports, tax, Aadhaar, PAN, scholarships or income certificates. Include your state for local rules.","Search","Specify the service and what you need to know.","I don’t know. I couldn’t find a verified source for this question.","Confirm with the office before relying on these details.","New question"],
  ml:["സർക്കാർ സ്രോതസ്സുകൾ","കേരളത്തിലെ ലൈസൻസ് പുതുക്കൽ അല്ലെങ്കിൽ വരുമാന സർട്ടിഫിക്കറ്റ് സംബന്ധിച്ച് ചോദിക്കൂ","തിരയുക","സേവനവും ചോദ്യവും വ്യക്തമാക്കുക.","യോജിച്ച രേഖ ലഭ്യമല്ല.","ഈ വിവരങ്ങൾ ഓഫീസിൽ സ്ഥിരീകരിക്കുക.","പുതിയ ചോദ്യം"],
  hi:["सरकारी स्रोत खोजें","केरल में लाइसेंस नवीनीकरण या आय प्रमाण पत्र के बारे में पूछें","खोजें","सेवा और अपना सवाल स्पष्ट करें।","कोई स्रोत नहीं मिला।","कार्यालय से पुष्टि करें।","नया सवाल"],
  ta:["அரசு ஆதாரங்கள்","கேரள உரிமம் புதுப்பித்தல் அல்லது வருமானச் சான்றிதழ் பற்றிக் கேளுங்கள்","தேடு","சேவையையும் கேள்வியையும் தெளிவுபடுத்தவும்.","ஆதாரம் கிடைக்கவில்லை.","அலுவலகத்தில் உறுதிப்படுத்தவும்.","புதிய கேள்வி"],
  te:["ప్రభుత్వ ఆధారాలు","కేరళ లైసెన్స్ పునరుద్ధరణ లేదా ఆదాయ పత్రం గురించి అడగండి","వెతకండి","సేవను, ప్రశ్నను స్పష్టం చేయండి.","ఆధారం దొరకలేదు.","కార్యాలయంలో నిర్ధారించండి.","కొత్త ప్రశ్న"],
  kn:["ಸರ್ಕಾರಿ ಮೂಲಗಳು","ಕೇರಳದ ಪರವಾನಗಿ ನವೀಕರಣ ಅಥವಾ ಆದಾಯ ಪ್ರಮಾಣಪತ್ರದ ಬಗ್ಗೆ ಕೇಳಿ","ಹುಡುಕಿ","ಸೇವೆ ಮತ್ತು ಪ್ರಶ್ನೆಯನ್ನು ಸ್ಪಷ್ಟಪಡಿಸಿ.","ಮೂಲ ಸಿಗಲಿಲ್ಲ.","ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.","ಹೊಸ ಪ್ರಶ್ನೆ"],
  bn:["সরকারি সূত্র","কেরলে লাইসেন্স নবায়ন বা আয় শংসাপত্র নিয়ে জিজ্ঞাসা করুন","খুঁজুন","পরিষেবা ও প্রশ্ন স্পষ্ট করুন।","সূত্র পাওয়া যায়নি।","অফিসে নিশ্চিত করুন।","নতুন প্রশ্ন"],
  mr:["सरकारी स्रोत","केरळमधील परवाना नूतनीकरण किंवा उत्पन्न दाखल्याबद्दल विचारा","शोधा","सेवा आणि प्रश्न स्पष्ट करा.","स्रोत सापडला नाही.","कार्यालयात खात्री करा.","नवीन प्रश्न"],
  gu:["સરકારી સ્રોત","કેરળમાં લાઇસન્સ નવીકરણ અથવા આવકના દાખલા વિશે પૂછો","શોધો","સેવા અને પ્રશ્ન સ્પષ્ટ કરો.","સ્રોત મળ્યો નથી.","કચેરીમાં ખાતરી કરો.","નવો પ્રશ્ન"],
  pa:["ਸਰਕਾਰੀ ਸਰੋਤ","ਕੇਰਲ ਵਿੱਚ ਲਾਇਸੈਂਸ ਨਵਿਆਉਣ ਜਾਂ ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ ਬਾਰੇ ਪੁੱਛੋ","ਖੋਜੋ","ਸੇਵਾ ਅਤੇ ਸਵਾਲ ਸਪਸ਼ਟ ਕਰੋ।","ਸਰੋਤ ਨਹੀਂ ਮਿਲਿਆ।","ਦਫ਼ਤਰ ਤੋਂ ਪੁਸ਼ਟੀ ਕਰੋ।","ਨਵਾਂ ਸਵਾਲ"],
  or:["ସରକାରୀ ସୂତ୍ର","କେରଳରେ ଲାଇସେନ୍ସ ନବୀକରଣ କିମ୍ବା ଆୟ ପ୍ରମାଣପତ୍ର ବିଷୟରେ ପଚାରନ୍ତୁ","ଖୋଜନ୍ତୁ","ସେବା ଓ ପ୍ରଶ୍ନ ସ୍ପଷ୍ଟ କରନ୍ତୁ।","ସୂତ୍ର ମିଳିଲା ନାହିଁ।","କାର୍ଯ୍ୟାଳୟରେ ନିଶ୍ଚିତ କରନ୍ତୁ।","ନୂଆ ପ୍ରଶ୍ନ"],
};

export default function Sources() {
  const {lang,setLang,t}=useLanguage();
  const [input,setInput]=useState("");
  const [answer,setAnswer]=useState<Result|null>(null);
  const [busy,setBusy]=useState(false);
  const [service,setService]=useState<Service>();
  const [previous,setPrevious]=useState<Lang>();
  const [override,setOverride]=useState<Lang|"auto">("auto");
  const [region,setRegion]=useState("Kerala");
  const directory=answer?.answeredBy==="directory";
  const portal=directory ? records.find(r=>"directory-"+r.id+"@1"===answer.cards[0]?.source)?.target : null;
  const reviewed=answer?.answeredBy==="reviewed";
  const web=directory || reviewed || answer?.answeredBy==="government";
  const output=override==="auto" ? answer?.detectedLang??lang : override;
  const reader=useReader(output);
  const translated=answer && output!==answer.lang;
  const reply=answer && (translated ? localize(answer,output) : answer);
  const source=reviewed ? "Local knowledge base · reviewed web source" : directory ? "Local knowledge base · government directory" : web ? "Government web · verified page" : reply?.status==="unavailable" ? "No verified answer"
    : reply?.status==="clarify" ? "Clarification needed"
    : translated ? "Fallback · local translation"
    : answer?.answeredBy==="flash_lite" ? "Gemini Flash-Lite"
    : answer?.answeredBy==="saved" ? "Cache · saved answer"
    : reply?.status==="confirm" ? "Fallback · office confirmation required"
    : "Fallback · verified template";
  const spoken=reply?.text??"";
  const say=(key:Parameters<typeof t>[0])=>languages[output].texts[key];
  const version=useRef(0);
  const pending=useRef<string|null>(null);
  const [kerala,setKerala]=useState(false);
  const active=useRef<AbortController|null>(null);
  const [title,hint,search,,,warn,reset]=labels[lang];
  function edit(value:string) {
    reader.stop();
    reader.clearReplay();
    active.current?.abort();
    version.current++;
    setInput(value);
    setAnswer(null);
    setBusy(false);
  }
  async function ask(q:string,browse=false) {
    const state=stateReply(q);
    if(state && pending.current) q=pending.current+" "+state;
    pending.current=null;
    edit(q);
    const id=version.current;
    setBusy(true);
    const controller=new AbortController();
    active.current=controller;
    const query={question:q,service,place:kerala && !mentionedPlaces(q).size ? "IN-KL" as const : undefined,previousLang:previous,defaultLang:lang,
      lang:override==="auto"?(browse?lang:undefined):override};
    let result:Result;
    try {
      const code=findRefusal({text:q,hidden:[]});
      if(code && code!=="not_covered") throw Error("Handle this request on device");
      const visitorId=localStorage.getItem("ragVisitor") || crypto.randomUUID();
      localStorage.setItem("ragVisitor",visitorId);
      const response=await fetch("/api/rag",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...query,visitorId}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),
      });
      if(!response.ok) throw Error("RAG unavailable");
      result=await response.json();
    } catch {
      if(controller.signal.aborted) return;
      const offline=await localAnswer(query);
      result=wantsUpdate(q) && offline.status==="found"
        ? {...offline,claims:[],cards:[],status:"unavailable",text:unknown[offline.lang]+" "+nextStep(offline.lang),retrieval:"local"}
        : {...offline,retrieval:"local"};
    }
    if(id!==version.current) return;
    setBusy(false);
    setAnswer(browse?{...result,detectedLang:lang}:result);
    if(result.status==="clarify" && (result.service || needsCertificateState(q)) && !/[@:]|\p{Nd}{4}/u.test(q)) pending.current=q;
    setKerala(!!result.cards.length && !!result.service && (mentionedPlaces(q).has("kerala") || !!query.place));
    if(result.cards.length && result.service) {
      setService(result.service);
      setPrevious(result.detectedLang??previous);
    } else {
      setService(undefined);
      setPrevious(undefined);
    }
  }
  return <>
    <header className={styles.header}><Wordmark/><Link href="/test/language">{t("label.title")}</Link>
      <select value={lang} aria-label={t("label.language")} onChange={e=>setLang(e.target.value as Lang)}>
        {Object.values(languages).map(l=><option value={l.lang} key={l.lang}>{l.ownName}</option>)}
      </select>
    </header>
    <main className={styles.page}>
      <h1>{title}</h1>
      <form onSubmit={e=>{e.preventDefault();void ask(input)}}>
        <label htmlFor="question">{hint}</label>
        <textarea id="question" rows={2} value={input} maxLength={512} onChange={e=>edit(e.target.value)}/>
        <div className="row"><button disabled={busy || !input.trim()} className="primary">{search}</button>
          <button type="button" className="reset" onClick={()=>{pending.current=null;setKerala(false);edit("");setService(undefined);setPrevious(undefined);setOverride("auto")}}>{reset}</button>
        </div>
      </form>
      {!answer && !input && <div className={styles.examples} lang={lang}>
        <h2>{suggestions[lang].title}</h2>
        {suggestions[lang].questions.map(q=>
          <button key={q} onClick={()=>ask(q)}>{q}<span aria-hidden="true">↗</span></button>)}
      </div>}
      <details className={styles.directory} lang="en">
        <summary lang={lang}>{suggestions[lang].browse}</summary>
        <p>{records.length} English listings across 28 states. District guidance applies only to the district shown. Live search covers selected income certificate questions in Telangana and Gujarat.</p>
        <label>State <select id="service-state" value={region} onChange={e=>setRegion(e.target.value)}>
          {[...new Set(records.map(r=>r.state))].sort().map(s=><option key={s}>{s}</option>)}
        </select></label>
        <div className={styles.topics}>
          {records.filter(r=>r.state===region).map(r=><button key={r.id} disabled={busy}
            onClick={e=>{e.currentTarget.closest("details")!.open=false;void ask(r.topic+" in "+r.state,true)}}>
            {topicName(r.topic,lang)}{r.district?" · "+r.district:""}
          </button>)}
        </div>
      </details>
      {service && <small lang="en">{kerala?"Kerala · ":""}{service==="income_certificate"?"Income certificate":"Driving licence renewal"}</small>}

      <section aria-live="polite">
        {busy && <p role="status">Checking sources…</p>}
        {reply && <div className={styles.answer}>
          <div className={styles.provider} id="answer-provider" lang="en">{source}</div>
          {answer?.retrieval==="hybrid" && <small lang="en">BM25 + {"vectorBackend" in answer && answer.vectorBackend==="qdrant"?"Qdrant":"local vectors"}</small>}
          <div className="row">
            <strong lang={output}>{languages[output].ownName}</strong>
            <select id="answer-language" aria-label={t("label.reading_language")} value={override}
              onChange={e=>{reader.stop();reader.clearReplay();setOverride(e.target.value as Lang|"auto")}}>
              <option value="auto">{t("label.auto")}</option>
              {Object.values(languages).map(l=><option key={l.lang} value={l.lang}>{l.ownName}</option>)}
            </select>
          </div>
          {reply.status==="confirm" && <p className={styles.warning}>{warn}</p>}
          <div id="spoken-answer" lang={output}>
            {reply.claims.length ? reply.claims.map(claim=><p key={claim.sources[0]}>
              <span>{claim.text}</span>{" "}
              {claim.sources.map(ref=><sup key={ref}><a href={"#"+ref}>[{answer!.cards.findIndex(c=>c.source===ref)+1}]</a></sup>)}
            </p>) : <p>{spoken}</p>}
          </div>
          <div className={styles.controls} lang={output}>
            <button id="speak-answer" disabled={reader.state==="starting"}
              onFocus={reader.prepare} onPointerEnter={reader.prepare}
              onClick={()=>reader.active ? reader.toggle() : reader.play(spoken,output)}>
              {say(reader.state==="starting"?"label.starting":reader.state==="playing"?"button.pause":
                reader.state==="paused"?"button.resume":reader.state==="failed"?"button.retry":"button.read_aloud")}
            </button>
            {reader.active && <button id="stop-answer" onClick={()=>reader.stop()}>{say("button.stop")}</button>}
            {reader.state==="failed" && <p role="alert">{say("error.failed")}</p>}
          </div>
        </div>}
        {!!reply?.claims.length && answer?.cards.map((card,i)=><article id={card.source} key={card.source} data-source={card.source} lang="en">
          <small>[{i+1}] {card.section} {card.status && " · "+languages[output].texts[`rule_status.${card.status}`]}</small>
          <blockquote lang={card.officialLang}>{card.officialLine}</blockquote>
          {output!=="en" && translatedLine(card.officialLine,output) && <p lang={output}>{translatedLine(card.officialLine,output)?.text}</p>}
          {portal && <a href={portal} target="_blank" rel="noreferrer">Open listed portal ↗</a>}
          {card.notes && <p>{card.notes}</p>}
          <footer><a href={card.url!} target="_blank" rel="noreferrer">{new URL(card.url!).hostname} ↗</a> · Checked {card.lastChecked}</footer>
        </article>)}
      </section>
    </main>
  </>;
}
