import fixed from "../voice/fixed.json";
import en from "../../languages/en.json";
import ml from "../../languages/ml.json";
import hi from "../../languages/hi.json";
import ta from "../../languages/ta.json";
import te from "../../languages/te.json";
import kn from "../../languages/kn.json";
import bn from "../../languages/bn.json";
import mr from "../../languages/mr.json";
import gu from "../../languages/gu.json";
import pa from "../../languages/pa.json";
import or from "../../languages/or.json";
export { findLanguage, type LanguageFound } from "./detect";
export {plainDigits,toDate,matchNames,numbersKept,type NameMatch} from "./normalize";
import {numbersKept} from "./normalize";

import enWords from "./supplement/en.json";
import mlWords from "./supplement/ml.json";
import hiWords from "./supplement/hi.json";
import taWords from "./supplement/ta.json";
import teWords from "./supplement/te.json";
import knWords from "./supplement/kn.json";
import bnWords from "./supplement/bn.json";
import mrWords from "./supplement/mr.json";
import guWords from "./supplement/gu.json";
import paWords from "./supplement/pa.json";
import orWords from "./supplement/or.json";
function complete(data:typeof en,words:typeof enWords) {
  const saved=Object.fromEntries(Object.keys(fixed[data.lang as keyof typeof fixed]).map(k=>[k,data.lang+"-"+k+".wav"]));
  return {...data,texts:{...words,...data.texts},audio:{...saved,"label.sample":data.lang+"-charvi.wav",
    "question.is_this_right":"confirm-"+data.lang+".wav",...data.audio}};
}
export const languages = {
  en:complete(en,enWords),
  ml:complete(ml,mlWords),
  hi:complete(hi,hiWords),
  ta:complete(ta,taWords),
  te:complete(te,teWords),
  kn:complete(kn,knWords),
  bn:complete(bn,bnWords),
  mr:complete(mr,mrWords),
  gu:complete(gu,guWords),
  pa:complete(pa,paWords),
  or:complete(or,orWords),
};
export type Lang = keyof typeof languages;
export type LanguageFile={lang:Lang;ownName:string;review:"checked"|"beta";texts:Record<string,string>;audio:Record<string,string>};
export type Translation={original:string;from:string;to:Lang;text:string;numbersKept:boolean;review:"checked"|"beta"};

// Accept only saved translations or an explicitly supplied candidate. A
// missing translation or changed protected value shows the original line.
export function translate(original:string,from:string,to:Lang,candidate?:string):Translation {
  if(!candidate && isLang(from)) {
    const key=(Object.keys(languages[from].texts) as TextKey[]).find(k=>languages[from].texts[k]===original);
    if(key) candidate=languages[to].texts[key];
  }
  const kept=!!candidate?.trim() && numbersKept(original,candidate);
  return {original,from,to,text:kept?candidate!:original,numbersKept:kept||!candidate,
    review:languages[to].review==="checked"?"checked":"beta"};
}
export type TextKey = keyof typeof languages.en.texts;
export const locales = { en: "en-IN", ml: "ml-IN", hi: "hi-IN",
  ta: "ta-IN", te: "te-IN", kn: "kn-IN", bn: "bn-IN", mr: "mr-IN", gu: "gu-IN", pa: "pa-IN", or: "or-IN" } as const;

export function isLang(value: string | null): value is Lang {
  return value !== null && Object.hasOwn(languages, value);
}

export function getText(key: TextKey, lang: Lang, values: Record<string, string | number> = {}) {
  const texts: Partial<Record<TextKey, string>> = languages[lang].texts;
  const template = texts[key] || languages.en.texts[key] || key;
  return template.replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : token
  );
}
