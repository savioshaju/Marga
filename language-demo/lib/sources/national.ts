import entries from "./national.json";
import type {Retrieval} from "./retrieve";
import type {Lang} from "../language";

type Topic=keyof typeof entries;
export function nationalTopic(question:string):Topic|undefined {
  const q=question.normalize("NFC").replace(/\p{Cf}/gu,"").trim().toLowerCase();
  const passport=/\bpassport\b|पासपोर्ट|പാസ്പോർട്ട്|பாஸ்போர்ட்|கடவுச்சீட்டு|పాస్పోర్ట్|ಪಾಸ್ಪೋರ್ಟ್|পাসপোর্ট|પાસપોર્ટ|ਪਾਸਪੋਰਟ|ପାସପୋର୍ଟ/u.test(q);
  const tax=/\b(?:income tax|tax|itr(?:[ -]?1)?)\b|आयकर|इनकम टैक्स|ആദായനികുതി|വരുമാന നികുതി|வருமான வரி|ఆదాయపు పన్ను|ಆದಾಯ ತೆರಿಗೆ|আয়কর|প্রত্যক্ষ কর|प्राप्तिकर|આવકવેરો|ਆਮਦਨ ਕਰ|ଆୟକର/u.test(q);
  const pan=/\bpan(?: card)?\b|पैन कार्ड|പാൻ കാർഡ്|பான் கார்டு|పాన్ కార్డు|ಪ್ಯಾನ್ ಕಾರ್ಡ್|প্যান কার্ড|પાન કાર્ડ|ਪੈਨ ਕਾਰਡ|ପାନ କାର୍ଡ/u.test(q);
  const aadhaar=/\ba+dhaa?r\b|\badhar\b|आधार|ആധാർ|ஆதார்|ఆధార్|ಆಧಾರ್|আধার|આધાર|ਆਧਾਰ|ଆଧାର/u.test(q);
  const scholarship=/\b(?:scholarships?|nsp|otr)\b|छात्रवृत्ति|शिष्यवृत्ती|സ്കോളർഷിപ്പ്|உதவித்தொகை|స్కాలర్|ವಿದ್ಯಾರ್ಥಿವೇತನ|বৃত্তি|શિષ્યવૃત્તિ|ਵਜ਼ੀਫ਼ਾ|ଛାତ୍ରବୃତ୍ତି/u.test(q);
  const licence=/\b(?:driving licen[cs]e|learner[a-z'’]* licen[cs]e|new licen[cs]e|dl)\b|ड्राइविंग लाइसेंस|ഡ്രൈവിംഗ് ലൈസൻസ്|ஓட்டுநர் உரிமம்|డ్రైవింగ్ లైసెన్స్|ಚಾಲನಾ ಪರವಾನಗಿ|ড্রাইভিং লাইসেন্স|वाहन परवाना|ડ્રાઇવિંગ લાઇસન્સ|ਡਰਾਈਵਿੰਗ ਲਾਇਸੈਂਸ|ଡ୍ରାଇଭିଂ ଲାଇସେନ୍ସ/u.test(q);
  if(/\b(?:attach|upload|enclose|attachments?)\b/i.test(q)) return;
  if([passport,tax,pan,aadhaar,scholarship,licence].filter(Boolean).length!==1 || /\b(?:update|correction|replace|download|link|change|track|expired|expiry|renew\w*|re[ -]?issue|lost|minor|child\w*|tatkaa?l|police|fee\w*|cost|status|time|days?|price|rate\w*|slabs?|deadline|late|due|penalty|refund|pay|calculate|how much|property|road|gst|business|eligib\w*|itr[ -]?[2-9]|uk|us|usa|canada|visa|foreign|salary|income certificate)\b|शुल्क|नवीनीकरण|नवीकरण|फीस|कितने दिन|दरें|ഫീസ്|പുതുക്ക|கட்டணம்|రుసుము|ಶುಲ್ಕ|ফি|ફી|ਫੀਸ|ଶୁଳ୍କ/u.test(q)) return;
  if(!/\b(?:documents?|docs|proofs?|papers?|checklist|details|need(?:ed)?|require(?:d|ments?)|necessary|chahiye|kagaz|venam|registration|enrolment|enrollment|apply)\b|दस्तावेज|कागज|कागज़|कागद|രേഖ|വേണം|ஆவண|தேவை|పత్ర|కావాలి|ದಾಖಲೆ|ಬೇಕು|নথি|কাগজ|દસ્તાવેજ|જોઈએ|ਦਸਤਾਵੇਜ਼|ਕਾਗਜ਼|କାଗଜ|ଦରକାର/u.test(q) && !/^(?:passport|income tax|tax|itr[ -]?1|a+dha+r|adhar|pan card|nsp otr)[?! ]*$/.test(q)) return;
  if(licence && !/new|learner|first|fresh|नया|नए|പുതിയ|புதிய|కొత్త|ಹೊಸ|নতুন|नवीन|નવું|ਨਵਾਂ|ନୂଆ/.test(q)) return;
  return passport?"passport":pan?"pan":aadhaar?"aadhaar":scholarship?"scholarship":licence?"licence":"tax";
}

export function nationalCard(topic:Topic):Retrieval["cards"][number] {
  const item=entries[topic];
  return {source:"national-"+topic+"@1",section:item.title,notes:"",url:item.url,
    officialLine:item.line,officialLang:"en",translation:null,summary:null,isSample:false,
    lastChecked:"2026-12-27",status:null,beingChecked:false,confirmWithOffice:false};
}
export function nationalText(card:Retrieval["cards"][number],lang:Lang) {
  if(card.source==="web-ITR-attachments" && card.url===entries.tax.url && card.officialLine==="ITR forms are annexure-less forms … "+entries.tax.line) return entries.tax.texts[lang];
  for(const key of Object.keys(entries) as Topic[]) {
    const saved=nationalCard(key);
    if(card.source===saved.source && card.url===saved.url && card.officialLine===saved.officialLine)
      return entries[key].texts[lang];
  }
}
