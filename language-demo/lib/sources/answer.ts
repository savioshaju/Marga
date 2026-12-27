import type {Lang} from "../language";
import {governmentSources} from "./government";
import type {Retrieval} from "./retrieve";
import templates from "./answers.json";

type Claim = {text:string; sources:string[]};
export type GroundedAnswer = {lang:Lang; status:Retrieval["status"]; text:string; claims:Claim[]};
const age="gov-licence-medical-age@1", portal="gov-licence-medical-portal@1";
const fee="gov-licence-fee@1";

// Only render versioned catalogue entries. Neither the user's words nor a
// supplied summary can introduce facts into the spoken text.
export function generateAnswer(result:Retrieval,lang:Lang):GroundedAnswer {
  const empty:GroundedAnswer={lang,status:"unavailable",text:"",claims:[]};
  if(result.status==="clarify") return {...empty,status:"clarify"};
  if(result.status==="unavailable" || !result.service || !result.cards.length) return empty;
  const api=governmentSources(result.service,"IN-KL");
  const refs=new Set(result.cards.map(c=>c.source));
  if(refs.size!==result.cards.length || refs.has(age)!==refs.has(portal)) return empty;
  const caution=refs.has(fee)||refs.has(age);
  if(caution!==(result.status==="confirm")) return empty;
  const claims:Claim[]=[];
  for(const card of result.cards) {
    const rule=api.records.find(r=>r.id+"@1"===card.source && r.version===1);
    if(!rule || card.isSample || rule.isSample || card.beingChecked ||
      card.additionalEvidence!==rule.additionalEvidence || card.officialLine!==rule.officialLine || card.url!==rule.url || card.status!==rule.status ||
      card.lastChecked!==rule.lastChecked || card.officialLang!==rule.officialLang ||
      card.section!==rule.section || card.notes!==rule.notes) return empty;
    const warning=[age,portal,fee].includes(card.source);
    if(warning!==card.confirmWithOffice || (!warning && !api.checkAnswer(rule.plainRule,[card.source]))) return empty;
    if(card.source===portal) continue; // quoted together with the statutory wording
    const key=rule.id.slice(4) as keyof typeof templates;
    if(!Object.hasOwn(templates,key)) return empty;
    const template=templates[key][lang];
    if(!template || /\p{Nd}/u.test(template)) return empty;
    const sources=[card.source];
    const values:Record<string,string>={};
    const line=rule.officialLine;
    const digits=line.match(/\d+/g) ?? [];
    if(card.source===age) {
      const other=result.cards.find(c=>c.source===portal)!;
      if(!line.includes("attained the age of forty") || !other.officialLine.includes("above 40 years")) return empty;
      sources.push(portal);
      values.n="40";
    } else if(card.source===fee) {
      if(digits.length!==3 || !rule.section.includes("old / new / service charge")) return empty;
      // Skip the historical fee. Never calculate a payable total.
      values.fee=digits[1];
      values.charge=digits[2];
      const form=rule.additionalEvidence?.match(/^Driving License in Form (\d+) \d+\/- (\d+)\/-$/);
      if (!form) return empty;
      values.form=form[1];
      values.cardFee=form[2];
    } else if(card.source==="gov-income-documents@1") {
      if (!rule.additionalEvidence?.includes("Form Sixteen")) return empty;
      values.form="16";
    } else if(digits.length===1) values.n=digits[0];
    if(Object.keys(values).some(name=>!template.includes("{"+name+"}"))) return empty;
    const text=template.replace(/\{(\w+)\}/g,(token,name)=>values[name]??token);
    if(/[{}]/.test(text)) return empty;
    claims.push({text,sources});
  }
  return {lang,status:result.status,claims,text:claims.map(c=>c.text).join("\n")};
}
