import {needsCertificateState} from "./updates";
import {nationalCard,nationalTopic} from "./national";
import {translatedLine} from "./index";
import type {Lang} from "../language";
import {findRefusal} from "../refusals";
import type {Retrieval} from "./retrieve";
import type {SemanticSearch} from "./hybrid";
import {directoryAnswer} from "./directory";
import {localize} from "./localize";
import {questionLanguage,retrieveQuestion,type Service} from "./retrieve";

export type Question = {
  question: string;
  lang?: Lang;
  previousLang?: Lang;
  defaultLang?: Lang;
  service?: Service;
  place?: "IN" | "IN-KL";
};

// Shared by the server and offline UI. Output overrides must never change
// retrieval, or become the detected language of the next question.
export async function localAnswer(input:Question,search?:SemanticSearch) {
  const {question,previousLang,defaultLang,service,place}=input;
  const refusal=findRefusal({text:question,hidden:[]});
  if(!place && !refusal && needsCertificateState(question)) {
    const lang=input.lang??previousLang??defaultLang??"en";
    const result:Retrieval={lang,service:null,status:"clarify",cards:[]};
    return {...result,...localize(result,lang),detectedLang:lang,answeredBy:"template" as const};
  }
  const topic=(!refusal || refusal==="not_covered") && nationalTopic(question);
  if(topic) {
    const detectedLang=questionLanguage(question,previousLang);
    const lang=input.lang??detectedLang??defaultLang??"en";
    const result:Retrieval={lang,service:null,status:"found",cards:[nationalCard(topic)]};
    return {...result,...localize(result,lang),detectedLang,answeredBy:"template" as const};
  }
  const entry=(!refusal || refusal==="not_covered") && !place && directoryAnswer(question);
  if(entry) {
    const detectedLang=/[^\x00-\x7f]/.test(question) ? questionLanguage(question,previousLang) : "en";
    const lang=input.lang??detectedLang??defaultLang??"en";
    return {...entry,...localize(entry,lang),detectedLang};
  }
  if(refusal) {
    const detectedLang=questionLanguage(question,previousLang);
    const lang=input.lang??detectedLang??defaultLang??"en";
    const result:Retrieval={status:"unavailable",cards:[],service:null,lang:detectedLang,refusal};
    return {...result,...localize(result,lang),detectedLang,answeredBy:"template" as const};
  }
  const result=await retrieveQuestion(question,{service,place,lang:previousLang,search});
  const lang=input.lang??result.lang??defaultLang??"en";
  const answer=localize(result,lang);
  return {...answer,cards:answer.claims.length?result.cards.map(c=>({...c,translation:translatedLine(c.officialLine,lang)})):[],service:result.service,
    detectedLang:result.lang,answeredBy:"template" as const};
}
