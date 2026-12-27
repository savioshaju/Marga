import { test,expect } from "@playwright/test";
import { retrieveQuestion } from "../lib/sources/retrieve";
import {generateAnswer} from "../lib/sources/answer";

// Second, manually authored set. Report top-one matches and abstentions separately.
const prompts:Record<string,string[]> = {
 "income-days":["When will I get my income certificate?","വരുമാന സർട്ടിഫിക്കറ്റ് എപ്പോൾ കിട്ടും?","आय प्रमाण पत्र आने में कितना वक्त लगता है?","வருமானச் சான்று கிடைக்க எத்தனை நாட்கள் ஆகும்?","ఆదాయ సర్టిఫికెట్ రావడానికి ఎంత సమయం పడుతుంది?","ಆದಾಯ ಪತ್ರ ಪಡೆಯಲು ಎಷ್ಟು ಸಮಯ ಬೇಕು?","আয়ের সার্টিফিকেট পেতে কত সময় লাগে?","उत्पन्नाचा दाखला मिळायला किती वेळ लागतो?","આવકનું પ્રમાણપત્ર કેટલા સમયમાં આવે?","ਆਮਦਨ ਦਾ ਸਰਟੀਫਿਕੇਟ ਕਿੰਨੇ ਦਿਨ ਲੈਂਦਾ ਹੈ?","ଆୟ ସାର୍ଟିଫିକେଟ ପାଇଁ କେତେ ସମୟ ଲାଗେ?","income certificate kittan ethra neram venam","income certificate banne me kitna time lagta hai"],
 "income-validity":["When does an income certificate expire?","വരുമാന സർട്ടിഫിക്കറ്റ് എത്ര നാൾ ഉപയോഗിക്കാം?","आय का प्रमाण पत्र कितने महीने मान्य है?","வருமானச் சான்றிதழின் செல்லுபடிக் காலம் என்ன?","ఆదాయ సర్టిఫికెట్ గడువు ఎంత?","ಆದಾಯ ಪತ್ರದ ಅವಧಿ ಎಷ್ಟು?","আয়ের প্রমাণপত্র কতদিন বৈধ থাকে?","उत्पन्न प्रमाणपत्राची मुदत किती?","આવકનું પ્રમાણપત્ર કેટલો સમય માન્ય રહે છે?","ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ ਦੀ ਮਿਆਦ ਕਦੋਂ ਮੁੱਕਦੀ ਹੈ?","ଆୟ ପ୍ରମାଣ ପତ୍ରର ବୈଧତା କେତେ?","income certificate ethra kaalam use cheyyam","aay certificate kab tak chalta hai"],
 "licence-fee":["How much do I pay to renew a licence?","ഡ്രൈവിംഗ് ലൈസൻസ് പുതുക്കാൻ എത്ര രൂപ വരും?","डीएल रिन्यू कराने में कितना पैसा लगेगा?","உரிமத்தை புதுப்பிக்க எவ்வளவு செலவு?","డ్రైవింగ్ లైసెన్స్ రెన్యువల్ ఫీజు ఎంత?","ಚಾಲನಾ ಪರವಾನಗಿ ನವೀಕರಿಸಲು ಎಷ್ಟು ಖರ್ಚು?","ড্রাইভিং লাইসেন্স নবায়নে কত খরচ?","वाहन परवाना नूतनीकरणाची फी काय?","લાયસન્સ રિન્યુ કરવામાં કેટલો ખર્ચ થશે?","ਡਰਾਈਵਿੰਗ ਲਾਇਸੈਂਸ ਨਵਿਆਉਣ ਦਾ ਖਰਚਾ ਕਿੰਨਾ?","ଡ୍ରାଇଭିଂ ଲାଇସେନ୍ସ ପାଇଁ ନବୀକରଣ ଫି କେତେ?","license puthukkan ethra paisa kodukkanam","DL renewal ka charge batao"],
 "licence-form-1a-examiner":["Which practitioner is authorised to fill in Form 1-A?","Form 1A aaru oppidanam","Form 1A pe sign kaun karega"],
 "income-ration-upload":["Do I need to attach a scan of my ration card for income proof?","income certificate inu ration card copy venamoo","income certificate ke liye ration card ki photocopy lagegi?"],
 "licence-test-late":["Will I have to take a driving test if my licence lapsed two years ago?","license expire aayi oru varsham kazhinju veendum test veno","DL expire hone ke do saal baad dobara test dena hoga?"],
};
test("score paraphrases without supplying language or service",async()=>{
  let correct=0,empty=0,total=0,language=0,grounded=0;
  const order=["en","ml","hi","ta","te","kn","bn","mr","gu","pa","or","ml","hi"];
  for(const [key,lines] of Object.entries(prompts))for(const [i,line] of lines.entries()){
    const result=await retrieveQuestion(line,{place:"IN-KL"});
    const expected=order[i];
    const answer=generateAnswer(result,result.lang??"en");
    if(answer.lang===expected) language++;
    else console.log("Unexpected language",line,answer.lang,expected);
    if(answer.lang===expected && answer.claims[0]?.sources.includes("gov-"+key+"@1")) grounded++;
    total++;
    if(result.cards[0]?.source==="gov-"+key+"@1") correct++;
    else {
      if(!result.cards.length) empty++;
      console.log("miss",line,result.cards[0]?.source??result.status);
    }
  }
  console.log({correct,total,empty,wrong:total-empty-correct,language,grounded});
  expect(grounded/total).toBeGreaterThanOrEqual(.8);
  expect(correct/total).toBeGreaterThanOrEqual(.8);
});
