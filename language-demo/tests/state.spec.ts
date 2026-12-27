import {test,expect} from "@playwright/test";
import {localAnswer} from "../lib/sources/local";
import {getSource} from "../lib/sources";
import {languages,type Lang} from "../lib/language";
import records from "../lib/sources/government.json";
import suggestions from "../app/test/sources/suggestions.json";

test("missing state asks before search, explicit states and national rules stay separate",async()=>{
  for(const question of ["How long does an income certificate take?", "Driving licence renewal fee", "income certificate validity","Who signs Form 1A?","आय प्रमाण पत्र कितने दिन में मिलता है?"]) {
    let calls=0;
    const result=await localAnswer({question},async()=>{calls++;return new Map()});
    expect(result,question).toMatchObject({status:"clarify",cards:[],claims:[]});
    expect(calls).toBe(0);
  }
  expect((await localAnswer({question:"How long does an income certificate take in Karnataka?"})).cards).toEqual([]);
  expect((await localAnswer({question:"Kerala income certificate time"})).status).toBe("found");
  expect((await localAnswer({question:"What is Form 2?"})).status).toBe("found");
  expect((await localAnswer({question:"Does someone who turns 40 need Form 1A to renew their licence?"})).status).toBe("confirm");
});
test("all official lines have protected translations and localized examples",async()=>{
  for(const lang of Object.keys(languages) as Lang[]){
    for(const question of suggestions[lang].questions) expect((await localAnswer({question})).claims.length,question).toBeGreaterThan(0);
    for(const r of records) {
      const card=await getSource(r.id+"@1",{notice:null},lang);
      if(lang!=="en")expect.soft(card?.translation,r.id+" "+lang).toMatchObject({original:r.officialLine,to:lang,numbersKept:true});
    }
  }
});

test("national documents stay apart from personalized advice and refusals",async()=>{
  for(const lang of Object.keys(languages) as Lang[]) {
    for(const [question,id] of [["Passport documents","passport"],["Income tax documents","tax"],["What documents do I need for Aadhaar?","aadhaar"],["PAN card documents","pan"],["Scholarship documents","scholarship"],["New driving licence documents","licence"]]) {
      const result=await localAnswer({lang,question});
      expect(result.cards[0].source).toBe("national-"+id+"@1");
      expect(result.lang).toBe(lang);
      expect(result.text.length).toBeGreaterThan(50);
    }
  }
  for(const question of ["What is my tax rate?","passport renewal fee","submit my passport documents for me","what documents for a child passport?"]) expect((await localAnswer({question})).claims).toEqual([]);
});
