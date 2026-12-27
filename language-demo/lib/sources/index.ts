import type { Lang,Translation } from "../language";
import {numbersKept} from "../language/normalize";
import quotes from "./quotes.json";
import records from "./government.json";
import samples from "./examples/planner.json";
import licence from "../form-help/form_2.json";
import tamil from "../form-help/income_ta.json";

type Status = "in_force" | "sources_differ" | "proposed";
type Evidence = { additionalEvidence?: string; officialLine: string; officialLang: string; isSample: boolean };
type Rule = Evidence & {
  id: string; version: number; plainRule: string; url: string;
  status: Status; lastChecked: string;
};
type State = {rule: string; lastChecked: string; beingChecked: boolean; confirmWithOffice: boolean};
type Journey = {
  notice: null | {
    isSample: boolean;
    details: readonly {name:string; original:string|null; lang:string; sure:"high"|"low"; confirmed:boolean}[];
  };
};
export type SourceCard = Evidence & {
  source: string; translation: Translation | null; url: string | null;
  status: Status | null; lastChecked: string | null;
  beingChecked: boolean; confirmWithOffice: boolean;
};

function clean(text: string) {
  return text.normalize("NFC").replace(/\s+/gu," ").trim();
}

// Compare complete quantities in order, including decimals, dates and repetitions.
function numbers(text: string) {
  const ascii = text.replace(/\p{Nd}/gu, digit => {
    const code = digit.codePointAt(0)!;
    for (const zero of [0x966,0x9e6,0xa66,0xae6,0xb66,0xbe6,0xc66,0xce6,0xd66]) {
      if (code >= zero && code < zero+10) return String(code-zero);
    }
    return digit;
  });
  return JSON.stringify(ascii.match(/[+-]?\p{Nd}+(?:[.,:/-]\p{Nd}+)*%?/gu) ?? []);
}

export function translatedLine(original:string,lang:Lang):Translation|null {
  if(lang==="en") return null;
  const text=quotes.find(q=>q.original===original)?.texts[lang];
  if(!text || !numbersKept(original,text)) return null;
  return {original,from:"en",to:lang,text,numbersKept:true,review:"beta"};
}

// Construct once per turn from the planner's applicable rules (service, place,
// date and eligibility already selected). No global notice or answer cache.
export function createSources(
  rules: readonly Rule[], states: readonly State[] = [],
  translations: readonly Translation[] = [],
) {
  const records = new Map<string, Rule>();
  for (const rule of rules) {
    const ref = rule.id+"@"+rule.version;
    if (records.has(ref)) throw Error("Duplicate rule reference "+ref);
    records.set(ref,rule);
  }
  const checks = new Map(states.map(state=>[state.rule,state]));

  function resolve(source:string, journey:Journey): SourceCard | null {
    if (source.startsWith("notice:")) {
      const notice = journey.notice;
      const matches = notice?.details.filter(item=>item.name===source.slice(7));
      if (!notice || matches?.length!==1) return null;
      const item = matches[0];
      if (!item.original?.trim() || (item.sure==="low" && !item.confirmed)) return null;
      return {source,officialLine:item.original,officialLang:item.lang,isSample:notice.isSample,
        translation:null,url:null,lastChecked:null,status:null,beingChecked:false,confirmWithOffice:false};
    }
    const rule = records.get(source);
    if (!rule?.officialLine.trim() || !rule.url.trim()) return null;
    const state = checks.get(source);
    return {source,additionalEvidence:rule.additionalEvidence,officialLine:rule.officialLine,officialLang:rule.officialLang,isSample:rule.isSample,
      url:rule.url, status:rule.status,translation:null,
      lastChecked:state && state.lastChecked>rule.lastChecked ? state.lastChecked : rule.lastChecked,
      beingChecked:state?.beingChecked ?? false, confirmWithOffice:state?.confirmWithOffice ?? false};
  }

  function matches(t:Translation,card:SourceCard) {
    return t.original===card.officialLine && t.from===card.officialLang && t.numbersKept
      && !!t.text.trim() && numbersKept(t.text,card.officialLine);
  }

  async function getSource(source:string,journey:Journey,lang:Lang):Promise<SourceCard|null> {
    const card = resolve(source,journey);
    if (card && card.officialLang!==lang) {
      const valid = translations.filter(t=>t.to===lang && matches(t,card));
      card.translation = valid.find(t=>t.review==="checked") ?? valid[0] ?? (card.officialLang==="en" ? translatedLine(card.officialLine,lang) : null);
    }
    return card;
  }

  // One complete approved statement per line. Free-form paraphrases are
  // rejected so the caller can use the original quote instead.
  function checkAnswer(text:string, sources:readonly string[], journey:Journey={notice:null}) {
    if (!text.trim() || !sources.length) return false;
    const allowed = new Set<string>();
    let sample:boolean|undefined;
    for (const ref of sources) {
      const card = resolve(ref,journey);
      if (!card || card.beingChecked || card.confirmWithOffice ||
          (card.status!==null && card.status!=="in_force")) return false;
      if (sample!==undefined && sample!==card.isSample) return false;
      sample = card.isSample;
      allowed.add(clean(card.officialLine));
      const plain = records.get(ref)?.plainRule;
      if (plain && numbers(plain)===numbers(card.officialLine)) allowed.add(clean(plain));
      for (const t of translations) {
        if (t.review==="checked" && matches(t,card)) allowed.add(clean(t.text));
      }
    }
    return allowed.has(clean(text)) || text.trim().split(/\r?\n/).every(line=>allowed.has(clean(line)));
  }
  return {getSource,checkAnswer};
}

const printed=["SAMPLE - வருமான சான்றிதழ் விண்ணப்பம்","படிவம்: EDIST-TN-101",
  "இணையதளம்: https://tnedistrict.tn.gov.in","கட்டணம்: Rs 60"];
const fields:Rule[]=[licence,tamil].flatMap(form=>form.fields.flatMap((field,i)=>{
  if(field.source.startsWith("gov-")) return [];
  const isSample=form===tamil;
  const line=isSample?printed[i]:field.label;
  return [{id:field.source.split("@")[0],version:1,officialLine:line,plainRule:line,
    officialLang:form.formLang,isSample,status:"in_force" as const,lastChecked:"2026-12-27",
    url:isSample?"/form-help?sample=09":"https://mparivahan.parivahan.gov.in/docs/Form-2.pdf#page="+("page" in field?field.page:3)}];
}));
const all=[...records,...samples,...fields].map(r=>{
  if(r.status!=="in_force" && r.status!=="proposed" && r.status!=="sources_differ") throw Error("Bad source status");
  return {...r,status:r.status as Status};
});
const catalogue=createSources(all,all.filter(r=>r.status==="sources_differ"||r.id==="gov-licence-fee")
  .map(r=>({rule:r.id+"@"+r.version,lastChecked:r.lastChecked,beingChecked:false,confirmWithOffice:true})));
export const {getSource}=catalogue;
export function checkAnswer(text:string,sources:readonly string[],journey:Journey={notice:null}) {
  // The planner supplies its entire active set. Scope a vetted short
  // rendering to its own sample line, never a live or proposed fee.
  const fee=samples.find(r=>r.id==="licence-fee" && r.version===1 && r.isSample);
  if(fee && sources.includes("licence-fee@1") && text===fee.plainRule.replace("renewal fee","fee") &&
    sources.every(ref=>samples.some(r=>r.id+"@"+r.version===ref && r.isSample)))
    return catalogue.checkAnswer(fee.plainRule,["licence-fee@1"]);
  return catalogue.checkAnswer(text,sources,journey);
}
