import {resolveLanguage} from "../language/detect";
import type {Lang} from "../language";
import {governmentSources} from "./government";
import type {SourceCard} from "./index";

export type Service = "income_certificate"|"licence_renewal";
type Context = {service?:Service; lang?:Lang; place?:"IN"|"IN-KL"};
type Hit = SourceCard & {section:string; notes:string; summary:string|null};
export type Retrieval = {
  status:"found"|"confirm"|"clarify"|"unavailable";
  service:Service|null; lang:Lang|null; cards:Hit[];
};

// Match all scripts together. Code switching and uncertain language detection
// should never prevent a search for a clearly identifiable topic.
const terms = {
  income:"income aay aayka aamdani amadani aaykar varumanam varumana varumaanam aadaayam aadayam adayam utpanna utpann upaj kamai വരുമാന आय आमदनी வருமான ఆదాయ ಆದಾಯ আয় আয় উৎপন্ন उत्पन्न આવક ਆਮਦਨ ଆୟ aadaya aavak aaya aae varumaan varuman incomeproof",
  licence:"licence license licences licenses dl driving laisens laisence ലൈസൻ ലൈസന് ലൈസെ ലൈസന്‍സ് लाइसेंस लाइसेन्स अनुज्ञप्ति परवाना ஓட்டுநர் உரிமம் லைசென உரிமத்தை లైసెన డ్రైవింగ్ ಚಾಲನಾ ಲೈಸೆನ ಪರವಾನಗಿ লাইসেন লাইচেন લાઇસન લાઈસન લાયસਨ લાયસન્સ ਲਾਇਸੰਸ ਲਾਈਸੈਂਸ ਲਾਇਸੈਂਸ ଲାଇସେନ୍ସ ଲାଇସେନ parvana parwana urimam paravanagi",
  renewal:"renew renewal renewing renewed puthukkaan puthukkan puthukkal puthukan puthukki navikaran naveekaran pudhuppikka puduppikka punaruddhar പുതുക്ക नवीनीकरण नूतनीकरण रिन्यू புதுப்ப పునరుద్ధ రిన్యూ ನವೀಕರ ನವೀಕರಣ নবায়ন নবায়ন નવીકરણ રિન્યુ ਨਵਿਆ ਨਵੀਨੀਕਰਨ ନବୀକରଣ",
  days:"days day time processing duration takes take issued wait receive samayam divasam divasangal divas din dino dina dinaa samay waqt vakt samaya naal naatkal roj rojulu somoy shomoy kittum kittumo milega lagega lagta lagte samya കിട്ടു ദിവസ സമയ എപ്പോൾ എത്രനാൾ നേരം दिन समय वक्त लगेगा मिलेगा मिलती मिलता நாள நாட்க நேரம் கிடைக்க రోజ సమయం వస్తుంది ದಿನ ಸಮಯ ಸಿಗು দিন সময় সময় লাগবে পাব दिवस वेळ मिळेल દિવસ સમય મળશે ਦਿਨ ਸਮਾਂ ਮਿਲੇ ਦିନ ସମୟ ମିଳିବ ଦିନ ଲାଗେ lagum kittan milne delivery neram long",
  validity:"valid validity expire expires expiry expiration lasts validitiy vaidhata vaidyata avadhi kalavadhi kaalavadhi calavadhi meyad mudat manyata കാലാവധി സാധുത വാലിഡിറ്റി ബാധകം वैधता वैध मान्य अवधि मुदत செல்லுபடி செல்லும் காலம் చెల్లుబా గడువు ಮಾನ್ಯತೆ ಮಾನ್ಯ ಅವಧಿ মেয়াদ মেয়াদ বৈধ कालावधी માન્ય મુદત અવધિ ਮਿਆਦ ਵੈਧ ବୈଧ ଅବଧି expirydate vaidh kalavathi kalavadi",
  docs:"documents document docs papers proof proofs paperwork attachments supporting rekhakal rekha kaagaz kagaz kagaj dastavez dastavej aavanangal patralu dakhalegalu kagoj nothi kagadpatre kagado dastavejo രേഖ ഡോക്യുമെ कागज कागज़ दस्तावेज़ दस्तावेज कागदपत्र ஆவண சான்றுகள் పత్ర డాక్యుమెంట ದಾಖಲೆ ಕಾಗದ কাগজ নথি દસ્તાવેજ કાગળ ਦਸਤਾਵੇਜ਼ ਕਾਗਜ਼ କାଗଜ ଦସ୍ତାବିଜ pramanangal kadalas kagazat kaagazat",
  where:"where apply application portal online edistrict evide evideya kahan kahaan kaha enga engu ekkada elli kothay kuthe kyaathi kyan kithe kouthi എവിടെ അപേക്ഷ ഓൺലൈൻ कहाँ कहां आवेदन अर्ज कुठे எங்கே எங்கு விண்ணப்ப ఎక్కడ దరఖాస్తు ಎಲ್ಲಿ ಅರ್ಜಿ কোথায় কোথায় আবেদন ક્યાં અરજી ਕਿੱਥੇ ਅਰਜ਼ੀ କେଉଁଠି ଆବେଦନ kahaaan evida evidunna evideyanu",
  ration:"ration rashan raashan reshan rasan pds റേഷൻ റേഷന് റേഷന राशन रेशन ரேஷன் ரேசன் రేషన్ ರೇಷನ್ রেশন રેશન ਰਾਸ਼ਨ ਰਾਸ਼ਨ ରାସନ",
  upload:"upload uploading scan copy attach photocopy apalod അപ്‌ലോഡ് അപ്ലോഡ് പകർപ്പ് കോപ്പി अपलोड प्रति कॉपी பதிவேற்ற நகல் అప్‌లోడ్ అప్లోడ్ ಅಪ್ಲೋಡ್ ಅಪ್‌ಲೋಡ್ আপলোড નકલ અપલોડ ਅਪਲੋਡ ଅପଲୋଡ",
  fee:"fee fees charge charges price cost amount payment paisa paise ethrafees shulk shulka kharcha khoroch kharch kharacha feesu rupa roopa roopaa rupaye rupay rupees ഫീസ ഫീ ഫീസ് ചെലവ തുക രൂപ शुल्क फीस फ़ीस खर्च रुपये கட்டணம் செலவு రుసుము ఫీజ ಶುಲ್ಕ ವೆಚ್ಚ ফি খরচ फी ફી ખર્ચ શુલ્ક ਫੀਸ ਖਰਚ ଫି ଶୁଳ୍କ ଖର୍ଚ୍ଚ kattanam rusumu chelav thuka",
  medical:"medical doctor fitness eyesight health medikal chikitsa മെഡിക്ക ഡോക്ട ആരോഗ്യ वैद्यकीय मेडिकल चिकित्सा स्वास्थ्य डॉक्टर மருத்துவ உடல்நல వైద్య మెడికల్ ವೈದ್ಯಕೀಯ ವೈದ್ಯ মেডিকেল চিকিৎস স্বাস্থ্য તબીબી મેડિકલ ડૉક્ટર ਮੈਡੀਕਲ ਡਾਕਟਰ ଡାକ୍ତରୀ ମେଡିକାଲ",
  age:"age aged years year older above over vayassu vayass vayasu umar saal varsh vay boyosh bochor vayas prayam വയസ പ്രായ വർഷ उम्र आयु साल वर्ष वय வயது வயதில் ఏళ వయస సంవత్సర ವಯಸ್ಸ ವರ್ಷ বয়স বয়স বছর ઉંમર વર્ષ ਉਮਰ ਸਾਲ ବୟସ ବର୍ଷ वयात वयाची vayassil vayasil vayasulo",
  examiner:"who sign signs signed signature examiner practitioner authorised authorized aaru aar kaun kon yaar yar evaru yaaru ആരാണ് ആര് ആരു ഒപ്പിട ഡോക്ടർ कौन हस्ताक्षर डॉक्टर कोण யார் கையொப்ப ఎవరు సంతక ಯಾರು ಸಹಿ কে স্বাক্ষর કોણ સહી ਕੌਣ ਦਸਤਖਤ କିଏ ଦସ୍ତଖତ",
  late:"late expired retest test tests delayed delay after kazhinju pinne baad pariksha dobara veendum കഴിഞ്ഞ ശേഷ ടെസ്റ്റ് പരീക്ഷ വീണ്ടും बाद दोबारा टेस्ट परीक्षा चाचणी नंतर பிறகு தேர்வு காலாவதியா పరీక్ష తర్వాత ಪರೀಕ್ಷೆ ನಂತರ পরীক্ষা পরে પછી ટેસ્ટ ਬਾਅਦ ਟੈਸਟ ପରେ ପରୀକ୍ଷା overdue lapsed",
  early:"before early advance when earliest window prior eppo eppol munpu mumpu munne kab pehle pahale eppudu mundu yavaga kobe kadhi kyare kadon kebe മുമ്പ മുൻപ എപ്പോ നേരത്തെ कब पहले अगोदर कधी எப்போது முன் ఎప్పుడు ముందు ಯಾವಾಗ ಮೊದಲು কবে আগে ક્યારે પહેલાં ਕਦੋਂ ਪਹਿਲਾਂ କେବେ ପୂର୍ବରୁ ahead beforehand soon expirykk",
  old:"old existing original current expired pazhaya purana purani പഴയ पुराना पुरानी मूल जुना பழைய పాత ಹಳೆಯ পুরনো જૂનું ਪੁਰਾਣਾ ପୁରୁଣା",
  option:"option tick select checkbox choose mark തിരഞ്ഞെടു ടിക്ക് विकल्प चुन निवड தேர்வு ఎంచుకో ಆಯ್ಕೆ নির্বাচন પસંદ ਚੁਣ ବିକଳ୍ପ",
  self:"declaration self selfdeclaration പ്രഖ്യാപനം സത്യവാങ്മൂലം घोषणा சுய அறிவிப்பு స్వీయ ಸ್ವಯಂ ঘোষণা ઘોષણા ਘੋਸ਼ਣਾ ଘୋଷଣା",
  form:"form forms faram farm pharam ഫോം ഫോറം ഫാം फॉर्म फार्म प्रपत्र अर्ज படிவ பாரம் ఫారం ఫారమ్ ಫಾರಂ ನಮೂನೆ ফর্ম ফরম ફોર્મ ਫਾਰਮ ଫର୍ମ",
};
const digits = [0x966,0x9e6,0xa66,0xae6,0xb66,0xbe6,0xc66,0xce6,0xd66];
function normalize(s:string) {
  return s.normalize("NFC").toLowerCase().replace(/[\u200b-\u200d]/g,"")
    .replace(/\p{Nd}/gu,c=>{
      const n=c.charCodeAt(0),base=digits.find(z=>n>=z&&n<z+10);
      return base ? String(n-base) : c;
    }).replace(/([a-z])\1{2,}/g,"$1$1");
}
const keys = Object.keys(terms) as (keyof typeof terms)[];
const index = keys.map(key=>({key,words:normalize(terms[key]).split(" ")}));
function topics(input:string) {
  const words = input.match(/[\p{L}\p{M}]+/gu) ?? [];
  const found = new Set<keyof typeof terms>();
  for(const {key,words:aliases} of index) {
    if (aliases.some(a=>words.some(w=>w===a ||
      (a.length>=3 && !/^[a-z]+$/.test(a) && w.startsWith(a)) ||
      (a.length>=4 && w.startsWith(a) && /^(inu|in|inte|nu|il|um|aan|ki|ka|ku|ge|er|la|ne|s)$/.test(w.slice(a.length)))
    ))) found.add(key);
  }
  return found;
}

// Generic service names are often English even when the question is not.
// Let distinctive local words break ties, without guessing when cues conflict.
const serviceCues: Partial<Record<Lang,RegExp>> = {
  ml:/\b(?:ethra|kalavadhi|kaalavadhi|munpu|mumpu|cheyyamo|cheyyanam|oppidanam|venamoo?|kittan|edukkum|evid[eay]+|puthukk[a-z]*)\b/,
  hi:/\b(?:kitn[aei]|pehle|lagega|lagta|chahiye|chaiye|milega|mujhe|batao|kab|kagaz|kharcha|kaun)\b/,
  ta:/\b(?:evlo|evvalavu|kattanam|ethana|pannanum|kidaikkum)\b/,
  te:/\b(?:rusumu|rojulu|padutundi|cheyali|kaavali)\b/,
  kn:/\b(?:eshtu|beku|sigutte|yaavaga|madabeku)\b/,
  bn:/\b(?:koto|kobe|kothay|khoroch|lagbe)\b/,
  mr:/\b(?:kiti|dakhala|lagtil|pahije|kuthe)\b|किती|नूतनीकरण|परवाना|दाखला/,
  gu:/\b(?:ketli|ketla|malse|dakhlo|chhe|kyare)\b/,
  pa:/\b(?:kinni|kinne|kadon|mainu|chahidi|kithe)\b/,
  or:/\b(?:kete|kemiti|lagiba|miliba|darkar)\b/,
};
function questionLanguage(text:string,previous?:Lang) {
  const detected=resolveLanguage(text,previous??null).lang;
  if(/[^\p{Script=Latin}\p{Script=Devanagari}\p{Script=Common}\s]/u.test(text)) return detected;
  const candidates=(Object.keys(serviceCues) as Lang[]).filter(l=>serviceCues[l]!.test(text));
  return candidates.length===1?candidates[0]:detected;
}

export async function retrieveQuestion(question:string, context:Context={}):Promise<Retrieval> {
  const raw=question.trim().slice(0,512);
  const text=normalize(raw).replace(/form\s*(?:no\.?|number)\s*/g,"form ").replace(/https?:\/\/\S+|\S+@\S+/g," ");
  const t=topics(text);
  const lang=questionLanguage(text,context.lang);
  if (/\bwhen (?:will|can|do|should) i (?:get|receive|expect)\b|എപ്പോൾ ലഭി|എപ്പോ കിട്ടും|kab milega/.test(text)) t.add("days");
  if (/എത്ര (?:നാൾ|കാലം) ഉപയോഗി|ethra (?:kaalam|kalam|naal) use|कब तक चल|कितने समय तक/.test(text)) t.add("validity");
  if (/खर्च|पैसा|ಖರ್ಚ|ವೆಚ್ಚ|ചെലവ്/.test(text)) t.add("fee");
  if (/डीएल|ഡ്രൈവിംഗ് ലൈസ|ಡ್ರೈವಿಂಗ್ ಲೈಸೆನ/.test(text)) t.add("licence");
  if (/\bhow long (?:is|does).*last|\bhow long is .*good for|\buntil when|kab tak|ethra naal valid/.test(text)) t.add("validity");
  if (/\bhow much|kitna paisa|कितना पैसा|എത്ര രൂപ/.test(text) && !t.has("days")) t.add("fee");
  if (/\b(?:prior to|ahead of|in advance|before)\b/.test(text)) t.add("early");
  const result:Retrieval={lang,service:null,status:"unavailable",cards:[]};
  if (!raw || question.trim().length>512 || /\b(?:birth certificate|death certificate|caste certificate|library|insurance|passport|pan card|visa|scholarship|otp|password|aadhaar|driving school|tax return|income tax|vehicle registration|learner|learners|duplicate|international|status|refund)\b/.test(text)) return result;
  const form = t.has("form") || /\bform\s*\d/.test(text);
  const number = form ? text.match(/(?:forms?|faram|farm|pharam|ഫോം|ഫോറം|ഫാം|फॉर्म|फार्म|प्रपत्र|படிவம்|பாரம்|ఫారం|ఫారమ్|ಫಾರಂ|ನಮೂನೆ|ফর্ম|ফরম|ફોર્મ|ਫਾਰਮ|ଫର୍ମ)\s*[-:]?\s*([0-9]+)(?:\s*-?\s*(a|എ|ए|ஏ|ఏ|ಎ|এ|એ|ਏ|ଏ)(?![\p{L}\p{M}]))?/u) : null;
  const id = number ? number[1]+(number[2]?"a":"") : "";
  if (id && !["1","1a","2"].includes(id)) return result;
  const income=t.has("income"), licence=t.has("licence")||t.has("renewal")||!!id;
  if (income && licence) return {...result,status:"clarify"};
  if (!income && !licence && context.service && (!t.size || text.split(/\s+/).length>7)) return result;
  const service=income?"income_certificate":licence?"licence_renewal":context.service;
  if (!service) {
    if (t.size && !/\b(?:birth|death|caste|marriage|residence|property|loan|salary)\b/.test(text)) result.status="clarify";
    return result;
  }
  result.service=service;
  const place=context.place??"IN-KL";
  if (/తెలంగాణ|తెలంగాన|ગુજરાત|तेलंगाना|तेलंगाणा|गुजरात|തെലങ്കാന|ഗുജറാത്ത്|தெலங்கானா|குஜராத்|ತೆಲಂಗಾಣ|ಗುಜರಾತ್|তেলেঙ্গানা|গুজরাট|തമിഴ്നാട്|കർണാടക|बिहार|दिल्ली|हरियाणा|தமிழ்நாடு|ಕರ್ನಾಟಕ/.test(text)) return result;
  if (/\b(?:delhi|bihar|haryana|tamil nadu|karnataka|punjab|guj[ae]rat|gujrat|maharashtra|tel[ae]ngana|hyderabad|ahmedabad|rajasthan|assam|uttar pradesh|uttarakhand|madhya pradesh|jharkhand|chhattisgarh|sikkim|meghalaya|nagaland|mizoram|manipur|tripura|arunachal pradesh|himachal pradesh|kashmir|ladakh|puducherry|chandigarh|lakshadweep|andaman|nicobar|daman|diu|dadra|odisha|bengal|goa|andhra pradesh)\b/.test(text)) return result;
  const api=governmentSources(service,place);
  const ids:string[]=[];
  if (service==="income_certificate") {
    if (t.has("fee") || t.has("medical") || t.has("licence")) return result;
    if (t.has("ration") && t.has("upload")) ids.push("ration-upload");
    if (t.has("upload") && !t.has("ration") && /\b(?:size|kb|mb|limit|pages)\b/.test(text)) return result;
    if (t.has("validity")) ids.push("validity");
    if (t.has("days") && (!t.has("validity") || /\b(?:take|processing|issued|takes)\b/.test(text))) ids.push("days");
    if (!ids.length && (t.has("ration") || t.has("docs"))) ids.push("documents");
    if (!ids.length && t.has("where")) ids.push("where");
  } else {
    if (t.has("ration")) return result;
    if (t.has("fee")) ids.push("fee");
    if (!id && !t.has("medical") && t.has("validity") && !t.has("renewal") &&
        !t.has("late") && !t.has("early") && !ids.length) return result;
    if (id==="1" || t.has("self")) ids.push("form-1");
    else if (id==="2") ids.push(t.has("option")?"form-2-option":"form-2");
    else if (id==="1a" || t.has("medical")) {
      if (t.has("age") || /\b\d{2}\b|need|required|mandatory|venam|veno|chahiye|വേണ|चाहिए|जरूरी/.test(text))
        ids.push("medical-age","medical-portal");
      else if (t.has("examiner")) ids.push("form-1a-examiner");
      else ids.push("where-form-1a");
    } else if (t.has("late") && !ids.length && (!t.has("early") || /retest|test|after|late/.test(text))) ids.push("test-late");
    else if (t.has("early") && !ids.length) ids.push("window");
    else if (t.has("old")) ids.push("old-licence");
    else if (t.has("docs")) ids.push("old-licence","form-2","form-1","medical-age","medical-portal");
    else if (form) ids.push("form-2");
  }
  if (!ids.length) return {...result,status:"clarify"};
  const prefix=service==="income_certificate"?"gov-income-":"gov-licence-";
  for(const suffix of ids) {
    const rule=api.records.find(r=>r.id===prefix+suffix);
    if (!rule) return {...result,cards:[]};
    const ref=rule.id+"@"+rule.version;
    const card=await api.getSource(ref,{notice:null},lang??"en");
    if (!card) return {...result,cards:[]};
    result.cards.push({...card,section:rule.section,notes:rule.notes,
      summary:api.checkAnswer(rule.plainRule,[ref]) ? rule.plainRule : null});
  }
  result.status=result.cards.some(c=>c.confirmWithOffice||c.beingChecked||c.status!=="in_force")?"confirm":"found";
  return result;
}
