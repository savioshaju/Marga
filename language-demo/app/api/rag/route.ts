import { languages } from "../../../lib/language";
import { answerQuestion } from "../../../lib/sources/rag";
import {BodyTooLarge,readJson} from "../../../lib/sources/bounded";

export async function POST(request: Request) {
  let input;
  try {
    input=await readJson(request,8192);
  } catch(error) {
    return Response.json({error:"Invalid RAG request"},{status:error instanceof BodyTooLarge?413:400});
  }
  const {question, visitorId, lang, previousLang, defaultLang, service, place} = input ?? {};
  if (typeof question !== "string" || !question.trim() || question.length > 512 ||
      typeof visitorId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(visitorId) ||
      [lang,previousLang,defaultLang].some(code => code !== undefined && (typeof code !== "string" || !Object.hasOwn(languages, code))) ||
      (service !== undefined && !["income_certificate", "licence_renewal"].includes(service)) ||
      (place !== undefined && !["IN", "IN-KL"].includes(place))) {
    return Response.json({error: "Invalid RAG request"}, {status: 400});
  }
  return Response.json(await answerQuestion({question, visitorId, lang, previousLang, defaultLang, service, place},request.signal),
    {headers:{"Cache-Control":"private, no-store"}});
}
