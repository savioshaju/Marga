import {test,expect} from "@playwright/test";
import {retrieveQuestion} from "../lib/sources/retrieve";
import {generateAnswer} from "../lib/sources/answer";

const targets=["income-days","income-validity","income-documents","licence-fee","licence-window","licence-medical-age"];
// Six different intents per script. Expected IDs are independent of the routing code.
const questions:Record<string,string[]>={
 en:["How long does an income certificate take?","How long is proof of income valid?","What documents are needed for an income certificate?","Cost to renew my driving licence?","How early can I renew my DL?","I am 40, is Form 1A required?"],
 ml:["വരുമാന സർട്ടിഫിക്കറ്റ് ലഭിക്കാൻ എത്ര ദിവസം വേണം?","വരുമാന സർട്ടിഫിക്കറ്റിന്റെ കാലാവധി എത്രയാണ്?","വരുമാന സർട്ടിഫിക്കറ്റിന് എന്തൊക്കെ രേഖകൾ വേണം?","ലൈസൻസ് പുതുക്കാനുള്ള ഫീസ് എത്ര?","ലൈസൻസ് എത്ര നേരത്തെ പുതുക്കാം?","ഫോം 1എ ഏത് പ്രായത്തിൽ വേണം?"],
 hi:["आय प्रमाण पत्र कितने दिन में मिलता है?","आय प्रमाणपत्र कब तक वैध है?","आय प्रमाण पत्र के लिए कौन से दस्तावेज चाहिए?","लाइसेंस नवीनीकरण का शुल्क कितना है?","लाइसेंस कितने दिन पहले नवीनीकृत करूं?","फॉर्म १ए किस उम्र में चाहिए?"],
 ta:["வருமான சான்றிதழ் எத்தனை நாளில் கிடைக்கும்?","வருமான சான்றிதழ் எவ்வளவு காலம் செல்லும்?","வருமான சான்றுக்கு என்ன ஆவணங்கள் தேவை?","ஓட்டுநர் உரிமம் புதுப்பிக்க கட்டணம் எவ்வளவு?","உரிமம் புதுப்பிக்க எப்போது விண்ணப்பிக்கலாம்?","படிவம் 1A எந்த வயதில் வேண்டும்?"],
 te:["ఆదాయ ధృవపత్రానికి ఎన్ని రోజులు పడుతుంది?","ఆదాయ పత్రం చెల్లుబాటు ఎంత?","ఆదాయ పత్రానికి అవసరమైన పత్రాలు ఏమిటి?","డ్రైవింగ్ లైసెన్స్ పునరుద్ధరణ రుసుము ఎంత?","లైసెన్స్ ఎన్ని రోజుల ముందు పునరుద్ధరించాలి?","ఫారం 1A ఏ వయసులో అవసరం?"],
 kn:["ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ ಎಷ್ಟು ದಿನಗಳಲ್ಲಿ ಸಿಗುತ್ತದೆ?","ಆದಾಯ ಪ್ರಮಾಣಪತ್ರದ ಮಾನ್ಯತೆ ಎಷ್ಟು?","ಆದಾಯ ಪ್ರಮಾಣಪತ್ರಕ್ಕೆ ಬೇಕಾದ ದಾಖಲೆಗಳು ಯಾವುವು?","ಚಾಲನಾ ಪರವಾನಗಿ ನವೀಕರಣ ಶುಲ್ಕ ಎಷ್ಟು?","ಪರವಾನಗಿ ಯಾವಾಗ ನವೀಕರಿಸಬೇಕು?","ನಮೂನೆ 1A ಯಾವ ವಯಸ್ಸಿಗೆ ಬೇಕು?"],
 bn:["আয় শংসাপত্র পেতে কত দিন লাগে?","আয় শংসাপত্রের মেয়াদ কত?","আয় শংসাপত্রের জন্য কী কাগজপত্র লাগে?","লাইসেন্স নবায়ন ফি কত?","লাইসেন্স কত আগে নবায়ন করা যায়?","ফর্ম ১এ কত বয়সে লাগে?"],
 mr:["उत्पन्न दाखला किती दिवसात मिळेल?","उत्पन्न दाखल्याची वैधता किती?","उत्पन्न दाखल्यासाठी कोणती कागदपत्रे लागतात?","परवाना नूतनीकरण शुल्क किती?","परवाना कधी नूतनीकरण करावा?","फॉर्म 1A कोणत्या वयात लागतो?"],
 gu:["આવકનો દાખલો કેટલા દિવસમાં મળશે?","આવકના દાખલાની મુદત કેટલી છે?","આવકના દાખલા માટે કયા દસ્તાવેજો જોઈએ?","લાઇસન્સ રિન્યુ કરવાની ફી કેટલી છે?","લાઇસન્સ ક્યારે રિન્યુ કરી શકું?","ફોર્મ 1A કઈ ઉંમરે જોઈએ?"],
 pa:["ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ ਕਿੰਨੇ ਦਿਨਾਂ ਵਿੱਚ ਮਿਲੇਗਾ?","ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ ਦੀ ਮਿਆਦ ਕਿੰਨੀ ਹੈ?","ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ ਲਈ ਕਿਹੜੇ ਕਾਗਜ਼ ਚਾਹੀਦੇ ਹਨ?","ਲਾਇਸੈਂਸ ਨਵਿਆਉਣ ਦੀ ਫੀਸ ਕਿੰਨੀ ਹੈ?","ਲਾਇਸੈਂਸ ਕਦੋਂ ਨਵਿਆ ਸਕਦੇ ਹਾਂ?","ਫਾਰਮ 1A ਕਿੰਨੀ ਉਮਰ ਵਿੱਚ ਚਾਹੀਦਾ ਹੈ?"],
 or:["ଆୟ ପ୍ରମାଣପତ୍ର କେତେ ଦିନରେ ମିଳିବ?","ଆୟ ପ୍ରମାଣପତ୍ରର ଅବଧି କେତେ?","ଆୟ ପ୍ରମାଣପତ୍ର ପାଇଁ କେଉଁ କାଗଜ ଦରକାର?","ଲାଇସେନ୍ସ ନବୀକରଣ ଶୁଳ୍କ କେତେ?","ଲାଇସେନ୍ସ କେବେ ନବୀକରଣ କରିବି?","ଫର୍ମ 1A କେତେ ବୟସରେ ଦରକାର?"],
 Manglish:["Enikku income certificate kittan ethra divasam edukkum?","Varumana certificate kalavadhi ethra?","income certificate inu enthellam rekhakal venam","licence puthukkaan fees ethra","license expiry munpu renew cheyyamo","40 vayassil Form 1A veno?"],
 Hinglish:["aay praman patra kitne din mei milega","income certificate kab tak valid rahega","aay praman patra ke liye kya kagaz chahiye","DL renew karne ka kharcha kitna hai","licence kitne din pehle renew karu","40 saal me form 1a chahiye kya"],
};
const roman=[
 ["ta", "varumanam certificate ethana naal aagum","license renewal kattanam evlo"],
 ["te","aadayam certificate enni rojulu padutundi","licence renewal rusumu entha"],
 ["kn","aadaya patra eshtu dina beku","license navikarana shulka eshtu"],
 ["bn","aay certificate koto din lagbe","licence renewal er khoroch koto"],
 ["mr","utpann dakhala kiti divas lagtil","parvana renewal shulk kiti"],
 ["gu","aavak no dakhlo ketla divas ma malse","license renewal fee ketli"],
 ["pa","aamdani certificate kinne din lagde","license renew karan di fees kinni"],
 ["or","aaya certificate kete dina lagiba","license renewal shulka kete"],
];
test("first government reference by question language",async()=>{
  let hits=0,total=0,automatic=0,answered=0;
  async function score(q:string,expected:string,lang:string) {
    const r=await retrieveQuestion(q,{place:"IN-KL"});
    const answer=generateAnswer(r,r.lang??"en");
    if(answer.claims[0]?.sources.includes("gov-"+expected+"@1")) answered++;
    if(answer.lang===lang) automatic++;
    else console.log("language",lang,r.lang,q);
    const correct=r.cards[0]?.source==="gov-"+expected+"@1";
    total++; if(correct) hits++; else console.log("MISS",q,r.cards[0]?.source,r.status);
    expect.soft(correct,q).toBe(true);
  }
  for (const [name,group] of Object.entries(questions)) for(const [i,q] of group.entries())
    await score(q,targets[i],name==="Manglish"?"ml":name==="Hinglish"?"hi":name);
  for(const [lang,days,fee] of roman){await score(days,targets[0],lang);await score(fee,targets[3],lang);}
  console.log({hits,total,answered,automatic});
  expect(answered).toBe(total);
});
test("every catalogue reference and verification flags",async()=>{
  for (const [q,expected] of [
    ["Do I need my old licence?","licence-old-licence"],["Which form for driving licence renewal?","licence-form-2"],
    ["What option do I tick on Form 2?","licence-form-2-option"],["Form 1 self declaration","licence-form-1"],
    ["Download Form 1-A","licence-where-form-1a"],["Who can sign form 1a?","licence-form-1a-examiner"],
    ["My licence expired 2 years ago. Retest?","licence-test-late"],["Where to apply for income certificate?","income-where"],
    ["Income certificate ration card upload cheyyano?","income-ration-upload"]]){
    expect((await retrieveQuestion(q,{place:"IN-KL"})).cards[0]?.source,q).toBe("gov-"+expected+"@1");
  }
  const r=await retrieveQuestion("At age 40 do I need Form 1A?");
  expect(r.status).toBe("confirm");
  expect(r.cards.map(c=>c.source)).toEqual(["gov-licence-medical-age@1","gov-licence-medical-portal@1"]);
  expect(r.cards.every(c=>!c.summary && c.confirmWithOffice)).toBe(true);
  expect((await retrieveQuestion("licence fees",{place:"IN-KL"})).status).toBe("confirm");
});
test("follow-up, missing evidence and jurisdiction",async()=>{
  expect((await retrieveQuestion("validity?",{service:"income_certificate",place:"IN-KL"})).cards[0]?.source).toBe("gov-income-validity@1");
  for (const q of ["","fees?","passport renewal fee","income certificate fee","medical certificate","income tax documents","licence renewal in Bihar","form 12","weather today","income certificate and licence fee","OTP 985645","what is my licence status?"]) {
    expect((await retrieveQuestion(q,{place:"IN-KL"})).cards,q).toHaveLength(0);
  }
  expect((await retrieveQuestion("income certificate documents",{place:"IN"})).cards).toHaveLength(0);
});
