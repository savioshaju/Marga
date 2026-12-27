import {test,expect} from "@playwright/test";
import {governmentSources} from "../lib/sources/government";
import comparisons from "../lib/sources/age-comparisons.json";

const licence=governmentSources("licence_renewal","IN-KL");
const income=governmentSources("income_certificate","IN-KL");
const journey={notice:null};

test("real evidence references resolve without sample collisions",async()=>{
  const ids=new Set<string>();
  for (const api of [licence,income]) for(const rule of api.records){
    const ref=rule.id+"@"+rule.version;
    expect(ids.has(ref)).toBe(false);
    ids.add(ref);
    expect(new URL(rule.url).hostname).toMatch(/\.gov\.in$|\.nic\.in$/);
    expect(await api.getSource(ref,journey,"en")).toMatchObject({
      officialLine:rule.officialLine, url:rule.url,isSample:false,lastChecked:rule.lastChecked,
    });
  }
  expect(ids.size).toBe(16);
  expect(await income.getSource("income-days@1",journey,"en")).toBeNull();
  expect(await licence.getSource("gov-income-days@1",journey,"en")).toBeNull();
  expect(governmentSources("income_certificate","IN").records).toHaveLength(0);
});

test("conflicting thresholds and partial fees cannot become definitive advice",async()=>{
  expect(comparisons.map(x=>x.age)).toEqual([35,40,50,60]);
  for(const record of comparisons.filter(x=>x.jurisdiction!=="India")){
    expect(licence.records.some(r=>r.url===record.url)).toBe(false);
  }
  for(const ref of ["gov-licence-medical-age@1","gov-licence-medical-portal@1","gov-licence-fee@1"]){
    const card=await licence.getSource(ref,journey,"en");
    expect(card?.confirmWithOffice).toBe(true);
    expect(licence.checkAnswer(card!.officialLine,[ref])).toBe(false);
  }
});

test("income validity and processing time stay distinct",()=>{
  const days=income.records.find(r=>r.id==="gov-income-days")!;
  expect(income.checkAnswer(days.plainRule,["gov-income-days@1"])).toBe(true);
  expect(income.checkAnswer(days.plainRule,["gov-income-validity@1"])).toBe(false);
  expect(income.checkAnswer("The certificate is valid for 6 years.",["gov-income-days@1"])).toBe(false);
});
