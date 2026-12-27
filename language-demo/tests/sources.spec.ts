import {test, expect} from "@playwright/test";
import {createSources} from "../lib/sources";

// Fixture from the team's example rule. It is not an official government claim.
const rule = {
  id:"income-days",version:1,plainRule:"An income certificate takes 6 working days.",
  officialLine:"SAMPLE LINE: Income certificates are issued within 6 working days.",
  officialLang:"en",isSample:true,url:"/sample-authority",status:"in_force",lastChecked:"2026-12-26",
} as const;
const ref="income-days@1", empty={notice:null};
const hi = {
  original:rule.officialLine,from:"en",to:"hi",numbersKept:true,review:"checked",
  text:"नमूना पंक्ति: आय प्रमाण पत्र ६ कार्य दिवसों के भीतर जारी किए जाते हैं।",
} as const;

test("resolve a version and reject missing or unsupported claims",async()=>{
  const {getSource,checkAnswer}=createSources([rule]);
  expect(await getSource(ref,empty,"en")).toMatchObject({officialLine:rule.officialLine,
    translation:null,url:rule.url,isSample:true,lastChecked:rule.lastChecked});
  expect(await getSource("income-days@2",empty,"en")).toBeNull();
  expect(checkAnswer(rule.plainRule,[ref])).toBe(true);
  for (const text of ["","Approval is guaranteed.","It costs 6 rupees.",
    "An income certificate takes 7 working days.",rule.plainRule+"\nApproval guaranteed."]) {
    expect(checkAnswer(text,[ref]),text).toBe(false);
  }
  expect(checkAnswer(rule.officialLine,[ref,"unknown@1"])).toBe(false);
  expect(checkAnswer(rule.officialLine,[])).toBe(false);
});

test("display warnings but withhold unqualified claims",async()=>{
  const state={rule:ref,lastChecked:"2027-02-01",beingChecked:true,confirmWithOffice:true};
  const api=createSources([rule],[state]);
  expect(await api.getSource(ref,empty,"ml")).toMatchObject({beingChecked:true,
    confirmWithOffice:true,lastChecked:state.lastChecked,translation:null});
  expect(api.checkAnswer(rule.plainRule,[ref])).toBe(false);
  for(const status of ["proposed","sources_differ"] as const)
    expect(createSources([{...rule,status}]).checkAnswer(rule.officialLine,[ref])).toBe(false);
});

test("translations preserve quantities even with local digits",async()=>{
  const bad={...hi,text:hi.text.replace("६","७")};
  const api=createSources([rule],[],[bad,hi]);
  expect((await api.getSource(ref,empty,"hi"))?.translation).toEqual(hi);
  expect(api.checkAnswer(hi.text,[ref])).toBe(true);
  expect(api.checkAnswer(bad.text,[ref])).toBe(false);
  expect(createSources([rule],[],[{...hi,review:"beta"}]).checkAnswer(hi.text,[ref])).toBe(false);
});

test("notice lines belong only to the current journey and require confidence", async()=>{
  const api=createSources([]);
  const item={name:"college_date",original:"Submit by 15 February.",lang:"en",sure:"low" as const,confirmed:false};
  const journey={notice:{isSample:true,details:[item]}};
  const key="notice:college_date";
  expect(await api.getSource(key,journey,"en")).toBeNull();
  item.confirmed=true;
  expect(await api.getSource(key,journey,"en")).toMatchObject({officialLine:item.original,url:null,status:null});
  expect(api.checkAnswer(item.original,[key],journey)).toBe(true);
  expect(api.checkAnswer(item.original,[key],empty)).toBe(false);
});
