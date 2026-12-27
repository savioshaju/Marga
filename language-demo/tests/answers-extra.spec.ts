import {test,expect} from "@playwright/test";
import {retrieveQuestion} from "../lib/sources/retrieve";
import {generateAnswer} from "../lib/sources/answer";

// Additional end-to-end probes. No language, topic, service or prior turn is supplied.
const queries = [
  ["en","income-ration-upload","Does Kerala ask me to upload a ration card copy for an income certificate?"],
  ["en","licence-medical-age","Does someone who turns 40 need Form 1A to renew their licence?"],
  ["ml","income-days","വരുമാന സർട്ടിഫിക്കറ്റ് കിട്ടാൻ എത്ര സമയമെടുക്കും?"],
  ["ml","licence-form-1","ഫോം 1 എന്തിനാണ് ഉപയോഗിക്കുന്നത്?"],
  ["hi","income-validity","मेरी आय का प्रमाण पत्र कितने समय तक मान्य रहेगा?"],
  ["hi","licence-form-2","लाइसेंस के नवीनीकरण के लिए कौन सा फॉर्म भरना होगा?"],
  ["ta","income-documents","வருமான சான்றிதழுக்கு வேண்டிய ஆவணங்கள் என்னென்ன?"],
  ["ta","licence-form-1","படிவம் 1 எதற்கு?"],
  ["te","income-days","ఆదాయ ధృవపత్రం పొందడానికి ఎన్ని రోజులు కావాలి?"],
  ["te","licence-form-2","ఫారం 2 దేనికి వాడాలి?"],
  ["kn","income-validity","ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ ಎಷ್ಟು ಕಾಲ ಮಾನ್ಯವಾಗಿರುತ್ತದೆ?"],
  ["kn","licence-fee","ನನ್ನ ಪರವಾನಗಿ ನವೀಕರಿಸಲು ಎಷ್ಟು ಶುಲ್ಕ ಕಟ್ಟಬೇಕು?"],
  ["bn","income-documents","আয় সার্টিফিকেট পেতে কী কী নথি প্রয়োজন?"],
  ["bn","licence-form-1","ফর্ম ১ কেন দরকার?"],
  ["mr","income-validity","माझ्या उत्पन्नाच्या दाखल्याची वैधता किती आहे?"],
  ["mr","licence-fee","माझा परवाना नूतनीकरण करण्याची फी किती आहे?"],
  ["gu","income-days","આવકનો દાખલો લેવા કેટલા દિવસ લાગે છે?"],
  ["gu","licence-form-2","ફોર્મ ૨ નો ઉપયોગ શું છે?"],
  ["pa","income-documents","ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ ਬਣਾਉਣ ਲਈ ਕਿਹੜੇ ਦਸਤਾਵੇਜ਼ ਚਾਹੀਦੇ ਹਨ?"],
  ["pa","licence-fee","ਮੇਰਾ ਲਾਇਸੈਂਸ ਨਵਿਆਉਣ ਦੀ ਫੀਸ ਦੱਸੋ"],
  ["or","income-days","ଆୟ ପ୍ରମାଣପତ୍ର ପାଇବାକୁ କେତେ ଦିନ ଲାଗେ?"],
  ["or","licence-form-2","ଫର୍ମ ୨ କାହିଁକି ଦରକାର?"],
  ["ml","income-validity","ente income certificate ethra months valid aanu?"],
  ["ml","licence-fee","licence renewalinu ethra roopa aavum?"],
  ["ml","income-documents","Varumana certificate edukkan enthokke documents venam?"],
  ["hi","income-days","Mera aay praman patra kitne dino mein aa jayega?"],
  ["hi","licence-fee","Mujhe apna license renew karna hai, fees kya hogi?"],
  ["hi","income-ration-upload","Income certificate banwane ke liye ration card ki copy upload karni hogi kya?"],
];
test("localized answer and evidence on additional paraphrases",async()=>{
  let lang=0,source=0,both=0;
  for(const [expected,id,q] of queries) {
    const r=await retrieveQuestion(q,{place:"IN-KL"});
    const a=generateAnswer(r,r.lang??"en");
    const right=a.claims[0]?.sources.includes("gov-"+id+"@1");
    lang+=Number(a.lang===expected);
    source+=Number(!!right);
    both+=Number(!!right && a.lang===expected);
    if(!right || a.lang!==expected) console.log("Miss",q,a.lang,a.claims[0]?.sources);
  }
  console.log({lang,source,both,total:queries.length});
  expect(both/queries.length).toBeGreaterThanOrEqual(.8);
});
