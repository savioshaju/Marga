const zeroes=[0x966,0x9e6,0xa66,0xae6,0xb66,0xbe6,0xc66,0xce6,0xd66,0x660,0x6f0];
export function plainDigits(text:string) {
  return text.normalize("NFC").replace(/\p{Nd}/gu,d=>{
    const code=d.codePointAt(0)!;
    const base=zeroes.find(z=>code>=z && code<z+10);
    return base===undefined?d:String(code-base);
  });
}
const months=[
  "jan january जनवरी जानेवारी ജനുവരി ஜனவரி జనవరి ಜನವರಿ জানুয়ারি જાન્યુઆરી ਜਨਵਰੀ ଜାନୁଆରୀ",
  "feb february फरवरी फ़रवरी फेब्रुवारी ഫെബ്രുവരി பிப்ரவரி ఫిబ్రవరి ಫೆಬ್ರವರಿ ফেব্রুয়ারি ફેબ્રુઆરી ਫਰਵਰੀ ଫେବୃଆରୀ",
  "mar march मार्च മാർച്ച് மார்ச் మార్చి ಮಾರ್ಚ್ মার্চ માર્ચ ਮਾਰਚ ମାର୍ଚ୍ଚ",
  "apr april अप्रैल एप्रिल ഏപ്രിൽ ஏப்ரல் ఏప్రిల్ ಏಪ್ರಿಲ್ এপ্রিল એપ્રિલ ਅਪ੍ਰੈਲ ଏପ୍ରିଲ",
  "may मई मे മേയ് മെയ് மே మే ಮೇ মে મે ਮਈ ମେ",
  "jun june जून ജൂൺ ஜூன் జూన్ ಜೂನ್ জুন જૂન ਜੂਨ ଜୁନ",
  "jul july जुलाई जुलै ജൂലൈ ஜூலை జూలై ಜುಲೈ জুলাই જુલાઈ ਜੁਲਾਈ ଜୁଲାଇ",
  "aug august अगस्त ऑगस्ट ഓഗസ്റ്റ് ஆகஸ்ட் ఆగస్టు ಆಗಸ್ಟ್ আগস্ট ઑગસ્ટ ઓગસ્ટ ਅਗਸਤ ଅଗଷ୍ଟ",
  "sep sept september सितंबर सितम्बर सप्टेंबर സെപ്റ്റംബർ செப்டம்பர் సెప్టెంబర్ ಸೆಪ್ಟೆಂಬರ್ সেপ্টেম্বর સપ્ટેમ્બર ਸਤੰਬਰ ସਿਤੰਬਰ ସେପ୍ଟେମ୍ବର",
  "oct october अक्टूबर ऑक्टोबर ഒക്ടോബർ அக்டோபர் అక్టోబర్ ಅಕ್ಟೋಬರ್ অক্টোবর ઓક્ટોબર ਅਕਤੂਬਰ ଅକ୍ଟୋବର",
  "nov november नवंबर नवम्बर नोव्हेंबर നവംബർ நவம்பர் నవంబర్ ನವೆಂಬರ್ নভেম্বর નવેમ્બર ਨਵੰਬਰ ନଭେମ୍ବର",
  "dec december दिसंबर दिसम्बर डिसेंबर ഡിസംബർ டிசம்பர் డిసెంబర్ ಡಿಸೆಂಬರ್ ডিসেম্বর ડિસેમ્બર ਦਸੰਬਰ ଡିସେମ୍ବର",
];
const names=new Map(months.flatMap((row,i)=>row.normalize("NFC").split(" ").map(m=>[m,i+1] as const)));
const datePattern=/(?<![\d./-])(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})([./ -])(\d{1,2})\5(\d{4})|(\d{1,2})(?:st|nd|rd|th)?\s+([\p{L}\p{M}]+),?\s+(\d{4}))(?!\d)/giu;
function iso(m:RegExpMatchArray) {
  const year=Number(m[1]||m[7]||m[10]);
  const month=Number(m[2]||m[6]||names.get(m[9]?.toLowerCase()));
  const day=Number(m[3]||m[4]||m[8]);
  if(year<1000 || !(month>=1 && month<=12) || day<1 || day>new Date(Date.UTC(year,month,0)).getUTCDate()) return null;
  return [year,String(month).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
}
export function toDate(text:string) {
  const hits=[...plainDigits(text).matchAll(datePattern)];
  return hits.length===1 ? iso(hits[0]) : null;
}

function lockedValues(text:string) {
  let line=plainDigits(text).toLowerCase().replace(/[–—]/g,"-");
  for(const m of [...line.matchAll(datePattern)]) line=line.replace(m[0],iso(m)??m[0]);
  line=line.replace(/(?:forms?|फॉर्म|फार्म|प्रपत्र|ഫോം|ഫോറം|படிவம்|ఫారం|ಫಾರಂ|ನಮೂನೆ|ফর্ম|ફોર્મ|ਫਾਰਮ|ଫର୍ମ)\s*[-:]?\s*(\d+)(?:\s*-?\s*(a|ए|എ|ஏ|ఏ|ಎ|এ|એ|ਏ|ଏ)(?![\p{L}\p{M}]))?/gu,
    (_,n,a)=>" form"+n+(a?"a":"")+" ");
  return line.match(/form\d+a?|[+-]?\d+(?:[.,:/-]\d+)*%?/gu)??[];
}
export function numbersKept(original:string,candidate:string) {
  return JSON.stringify(lockedValues(original))===JSON.stringify(lockedValues(candidate));
}

export type NameMatch={first:string;second:string;result:"same"|"different"|"unsure";personSaid:boolean|null};
// Conservative phonetic comparison. Preserve initials, long vowels and order.
// Incomplete names and uncertain readings require explicit confirmation.
const sounds:Record<string,string>={};
const indic=[
  "अआइईउऊऋऍऎएऐऑऒओऔ","कखगघङचछजझञटठडढणतथदधनऩपफबभमयरऱलळऴवशषसह",
  "ािीुूृॄॅॆेैॉॊोौ्",
];
const roman=[
  "a aa i ii u uu ri e e e ai o o o au",
  "k kh g gh ng ch chh j jh ny t th d dh n t th d dh n n p ph b bh m y r r l l zh v sh sh s h",
  "aa i ii u uu ri ri e e e ai o o o au -",
];
for(const base of zeroes.slice(0,9)) for(const [i,row] of indic.entries())
  [...row].forEach((c,j)=>{sounds[String.fromCharCode(c.charCodeAt(0)+base-0x966)]=roman[i].split(" ")[j]});
Object.assign(sounds,{"ൻ":"n-","ർ":"r-","ൽ":"l-","ൾ":"l-","ൺ":"n-"});
function phonetic(word:string) {
  let out="",inherent=false;
  for(const c of word) {
    const sound=sounds[c];
    if(!sound) return null;
    if(sound==="-" || sound.endsWith("-")) {
      out+=sound.slice(0,-1);
      inherent=false;
      continue;
    }
    const consonant=!/^[aeiou]/.test(sound);
    if(inherent && consonant) out+="a";
    out+=sound;
    inherent=consonant;
  }
  return out;
}
export function matchNames(first:string,second:string):NameMatch {
  const clean=(s:string)=>s.normalize("NFC").toLowerCase().replace(/[\u200b-\u200d]/gu,"")
    .replace(/[. -]+/g," ").trim();
  const [a,b]=[clean(first),clean(second)];
  const match:NameMatch={first,second,result:"unsure",personSaid:null};
  if(!a || !b || ![a,b].every(s=>/^[\p{L}\p{M} ]+$/u.test(s))) return match;
  if(a===b) return {...match,result:"same"};
  const left=a.split(" "),right=b.split(" ");
  if(left.length!==right.length || [...left,...right].some(w=>w.length<2)) return match;
  const latin=(w:string)=>/^[a-z]+$/.test(w);
  const comparable=(s:string)=>s.replace(/aa/g,"a").replace(/ee|ii/g,"i").replace(/oo|uu/g,"u");
  const key=(w:string)=>latin(w)?w:phonetic(w);
  const pairs=left.map((w,i)=>[key(w),key(right[i])]);
  if(pairs.some(([x,y])=>!x||!y)) return match;
  if(pairs.every(([x,y])=>comparable(x!)===comparable(y!))) {
    if(left.length>=2 && latin(left[0])!==latin(right[0])) match.result="same";
  } else if(pairs.every(([x,y])=>x![0]!==y![0])) match.result="different";
  return match;
}
