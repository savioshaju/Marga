import {test,expect} from "@playwright/test";
import suggestions from "../app/test/sources/suggestions.json";
import {answerQuestion} from "../lib/sources/rag";
import {localAnswer} from "../lib/sources/local";
import {vectorStore} from "../lib/sources/vectors.mjs";
import records from "../lib/sources/government.json";

test("all 33 prompts cite their rules and fee queries use pinned E5 without Gemini",async()=>{
  const original=globalThis.fetch, env=process.env;
  process.env={...env,QDRANT_URL:"http://127.0.0.1:16333",GEMINI_API_KEY:"fixture",RAG_EMBEDDINGS:"auto"};
  let calls=0;
  try {
    expect(vectorStore(records).collection).toBe("marga_rules_b7538853f84272f59457");
    globalThis.fetch=async(url,init)=>{
      expect(String(url)).toContain("/marga_rules_b84f1123982ecd6b4848/points/query");
      expect(JSON.parse(String(init?.body)).query).toHaveLength(384);
      calls++;
      return Response.json({status:"ok",result:{points:[{score:0.9,payload:{service:"licence_renewal",place:"IN-KL",ref:"gov-licence-fee@1"}}]}});
    };
    for(const {questions} of Object.values(suggestions)){
      const [days,docs,fee]=questions;
      expect((await localAnswer({question:days})).claims[0].sources).toContain("gov-income-days@1");
      const proof=await localAnswer({question:docs});
      expect(proof.claims[0].sources).toContain("gov-income-documents@1");
      expect(proof.text).toContain("16");
      const result=await answerQuestion({question:fee,visitorId:"test"});
      expect(result).toMatchObject({retrieval:"hybrid",embeddingModel:"e5",vectorBackend:"qdrant",status:"confirm"});
      expect(result.text.match(/\d+/g)).toEqual(["200","60","7","200"]);
    }
    expect(calls).toBe(11);
  } finally {globalThis.fetch=original;process.env=env;}
});
