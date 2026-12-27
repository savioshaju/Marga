import {certificateText,faq} from "./updates";
import type {Lang} from "../language";
import {nationalText} from "./national";
import {getText} from "../language";
import type {GroundedAnswer} from "./answer";
import {generateAnswer} from "./answer";
import type {Retrieval} from "./retrieve";
import {unknown,clarify} from "./messages";
import records from "./services.json";
import phrases from "./phrases.json";
import guidance from "./guidance.json";

type Listing = typeof records[number];
type Local = Exclude<Lang,"en">;
export function topicName(topic:string, lang:Lang) {
  return lang!=="en" && Object.hasOwn(phrases,topic) ? phrases[topic as keyof typeof phrases][lang] : topic;
}

function districtText(row:Listing,lang:Local) {
  if(Object.hasOwn(guidance,row.id)) return guidance[row.id as keyof typeof guidance][lang];
  // Preserve proper names and addresses as printed by the district.
  if(row.id.endsWith("-fact")) return phrases.office[lang]+" — "+row.evidence;
  return phrases.listing[lang];
}

export function listingText(row:Listing, lang:Lang) {
  if(lang==="en") return row.answer;
  const scope=row.district ? row.district+" "+phrases.district[lang]+", "+row.state : row.state;
  return scope+". "+topicName(row.topic,lang)+". "+districtText(row,lang);
}

function districtAnswer(source:string,line:string,lang:Lang) {
  if(lang==="en") {
    if(source==="web-Hyderabad-apply" && /Form 17 [–-] Application for INCOME CERTIFICATE/i.test(line))
      return "Hyderabad district, Telangana lists Form 17 for income certificate applications. Open the district forms page below.";
    if(source==="web-Ahmedabad-apply" && line.includes("https://www.digitalgujarat.gov.in/Citizen/CitizenService.aspx"))
      return "Ahmedabad district, Gujarat directs income certificate applicants to Digital Gujarat and lists the Mamlatdar Office.";
    if(!line.includes("નિકાલની સમય મર્યાદા કુલ ૧ દિવસ. ફી રુ. ૨૦/-")) return;
    if(source==="web-Ahmedabad-time" || source==="web-Ahmedabad-fee")
      return "The Ahmedabad collectorate in Gujarat lists "+(source.endsWith("-time")?"a processing time of 1 day":"a fee of ₹20")+" for an income certificate. Check with your district if you live elsewhere.";
    return;
  }
  const title=phrases["income certificate"][lang];
  const district=phrases.district[lang];
  if(source==="web-Hyderabad-apply" && /Form 17 [–-] Application for INCOME CERTIFICATE/i.test(line))
    return "Hyderabad "+district+", Telangana. "+title+". "+phrases.apply[lang]+" — "+phrases.form[lang]+" 17.";
  const scope="Ahmedabad "+district+", Gujarat. "+title+". ";
  if(source==="web-Ahmedabad-apply" && line.includes("https://www.digitalgujarat.gov.in/Citizen/CitizenService.aspx"))
    return scope+phrases.apply[lang]+" — Digital Gujarat. Mamlatdar "+phrases.office[lang]+".";
  if(!line.includes("નિકાલની સમય મર્યાદા કુલ ૧ દિવસ. ફી રુ. ૨૦/-")) return;
  if(source==="web-Ahmedabad-time") return scope+phrases.time[lang]+" — 1 "+phrases.day[lang]+".";
  if(source==="web-Ahmedabad-fee") return scope+phrases.fee[lang]+" — ₹20.";
}

// Re-render from evidence when the reading language changes. Failure messages
// are speakable but must never gain claims, citations or provider approval.
export function localize(result:Retrieval,lang:Lang):GroundedAnswer {
  const empty:GroundedAnswer={status:"unavailable",lang,text:unknown[lang],claims:[]};
  if(result.refusal) return {...empty,text:(result.refusal==="not_covered"?unknown[lang]:getText(`refusal.${result.refusal}`,lang))
    +" "+getText(`instead.${result.refusal}`,lang)};
  if(result.status==="unavailable") return empty;
  if(result.status==="clarify") return {...empty,status:"clarify",text:result.service?getText("question.which_state",lang):clarify[lang]};
  if(result.service) {
    const answer=generateAnswer(result,lang);
    return answer.claims.length ? answer : empty;
  }
  if(result.cards.length!==1) return empty;
  const card=result.cards[0];
  const row=records.find(r=>"directory-"+r.id+"@1"===card.source);
  let text:string|undefined;
  if(row && card.url===row.url && card.officialLine===row.evidence) text=listingText(row,lang);
  else if(card.source.startsWith("web-Kerala-") && card.url===faq) text=certificateText(card.officialLine,lang);
  else text=nationalText(card,lang)??districtAnswer(card.source,card.officialLine,lang);
  if(!text) return empty;
  return {status:"found",lang,text,claims:[{text,sources:[card.source]}]};
}
