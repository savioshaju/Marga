import type {Lang} from "../language";
import {mentionedPlaces,outsideKerala} from "./places";

// Remove freshness words only for matching. They still force a live check.
const freshness=/\b(?:latest|updated?|recent(?:ly)?|currently|as of today|today|new rules?|current)\b|നിലവിലെ|പുതിയതായി|ഇപ്പോഴത്തെ|नवीनतम|ताज़ा|अभी|தற்போதைய|சமீபத்திய|తాజా|ప్రస్తుత|ಇತ್ತೀಚಿನ|ಪ್ರಸ್ತುತ|সর্বশেষ|বর্তমান|सध्या|હાલની|તાજેતરની|ਤਾਜ਼ਾ|ਮੌਜੂਦਾ|ସର୍ବଶେଷ|ବର୍ତ୍ତମାନ/giu;
export function withoutFreshness(question:string) {
  return question.replace(/\bcurrent (?=(?:driving )?licen[cs]e\b)/gi,"existing ").replace(freshness," ").replace(/\s+/g," ").trim();
}
export function wantsUpdate(question:string) {
  return !!question.replace(/\bcurrent (?=(?:driving )?licen[cs]e\b)/gi,"").match(freshness);
}

export const faq="https://edistrict.kerala.gov.in/generalService.htm?event=faq";
const certificates=["Income Certificate","Domicile Certificate","Family Membership Certificate",
  "Dependency Certificate","Identification Certificate","Land Certificate","Life Certificate"];
export function needsCertificateState(question:string) {
  const q=withoutFreshness(question).toLowerCase();
  return !mentionedPlaces(q).size && !outsideKerala(q) &&
    certificates.slice(1).some(c=>q.includes(c.toLowerCase())) &&
    /\b(validity|valid|processing|time|days?|take)\b/.test(q);
}
export function certificateQuery(question:string,keralaContext=false) {
  const q=withoutFreshness(question).toLowerCase();
  if(outsideKerala(q) || !(mentionedPlaces(q).has("kerala") || keralaContext)) return;
  const title=certificates.find(c=>q.includes(c.toLowerCase()));
  if(!title) return;
  const rest=q.replace(title.toLowerCase(),"");
  if(/\bvalid(?:ity)?\b/.test(rest) && /\b(?:processing|working|issue|take)\b/.test(rest)) return;
  if(rest.replace(/\b(?:kerala|edistrict|what|is|the|in|for|of|how|long|does|it|take|takes|to|a|an|many|valid|validity|period|processing|time|working|days?|issue|issued|get|please|tell|me)\b/g,"").match(/[\p{L}\p{N}]/u)) return;
  const validity=/\bvalid(?:ity)?\b/.test(rest);
  if(!validity && !/\b(?:time|days?|take|takes|processing)\b/.test(rest)) return;
  return {title,validity};
}

// A bare cell from exactly one official table row. No invented dates or units.
export function tableLine(html:string,title:string,validity:boolean) {
  const lines=[];
  for(const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
    const cells=Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),
      m=>m[1].replace(/<[^>]+>/g," ").replace(/&nbsp;|\s+/g," ").trim());
    if(cells.length!==3 || cells[1].toLowerCase()!==title.toLowerCase()) continue;
    if((validity?/^[1-9]\d? years?$/i:/^[1-9]\d? working days?$/i).test(cells[2]))
      lines.push(title+" "+cells[2]);
  }
  return lines.length===1?lines[0]:undefined;
}

const labels:Record<Lang,[string,string,string]>={
  en:["Working days","Validity (years)","Please check with the issuing office for the latest rule."],
  ml:["പ്രവൃത്തി ദിവസങ്ങൾ","കാലാവധി (വർഷം)","ഏറ്റവും പുതിയ നിയമം ബന്ധപ്പെട്ട ഓഫീസിൽ സ്ഥിരീകരിക്കുക."],
  hi:["कार्य दिवस","वैधता (वर्ष)","नवीनतम नियम की पुष्टि संबंधित कार्यालय से करें।"],
  ta:["வேலை நாட்கள்","செல்லுபடியாகும் காலம் (ஆண்டுகள்)","சமீபத்திய விதியை வழங்கும் அலுவலகத்தில் சரிபார்க்கவும்."],
  te:["పని దినాలు","చెల్లుబాటు (సంవత్సరాలు)","తాజా నిబంధనను సంబంధిత కార్యాలయంలో నిర్ధారించండి."],
  kn:["ಕೆಲಸದ ದಿನಗಳು","ಮಾನ್ಯತೆ (ವರ್ಷಗಳು)","ಇತ್ತೀಚಿನ ನಿಯಮವನ್ನು ಸಂಬಂಧಿತ ಕಚೇರಿಯಲ್ಲಿ ಪರಿಶೀಲಿಸಿ."],
  bn:["কর্মদিবস","মেয়াদ (বছর)","সর্বশেষ নিয়মটি সংশ্লিষ্ট দপ্তরে যাচাই করুন।"],
  mr:["कामाचे दिवस","वैधता (वर्षे)","नवीनतम नियम संबंधित कार्यालयात तपासा."],
  gu:["કામકાજના દિવસો","માન્યતા (વર્ષ)","તાજેતરનો નિયમ સંબંધિત કચેરીમાં તપાસો."],
  pa:["ਕੰਮਕਾਜੀ ਦਿਨ","ਵੈਧਤਾ (ਸਾਲ)","ਤਾਜ਼ਾ ਨਿਯਮ ਸੰਬੰਧਿਤ ਦਫ਼ਤਰ ਤੋਂ ਪਤਾ ਕਰੋ।"],
  or:["କାର୍ଯ୍ୟ ଦିବସ","ବୈଧତା (ବର୍ଷ)","ସମ୍ପୃକ୍ତ କାର୍ଯ୍ୟାଳୟରେ ସଦ୍ୟତମ ନିୟମ ଯାଞ୍ଚ କରନ୍ତୁ।"],
};
export const nextStep=(lang:Lang)=>labels[lang][2];
export function certificateText(line:string,lang:Lang) {
  const title=certificates.find(c=>line.startsWith(c+" "));
  if(!title) return;
  const match=line.slice(title.length+1).match(/^([1-9]\d?) (years?|working days?)$/i);
  if(!match) return;
  return "Kerala eDistrict · "+title+". "+labels[lang][/year/i.test(match[2])?1:0]+" — "+match[1]+".";
}
