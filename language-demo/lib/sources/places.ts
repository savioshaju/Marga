import records from "./services.json";

export const states=[...new Set(records.map(r=>r.state))].sort();
const districts=[...new Set(records.flatMap(r=>r.district?[r.district]:[]))];

// Normalize common local spellings before applying the same jurisdiction
// checks in the rule, directory and live paths.
const localNames:Record<string,string>={
  Kerala:"കേരള കേരളം केरल केरळ கேரள కేరళ ಕೇರಳ কেরল কেরালা કેરળ ਕੇਰਲ କେରଳ",
  Gujarat:"ગુજરાત गुजरात ഗുജറാത്ത குஜராத గుజరాత ಗುಜರಾತ গুজরাট ਗੁਜਰਾਤ ଗୁଜରାଟ",
  Telangana:"తెలంగాణ తెలంగాన तेलंगाना तेलंगाणा തെലങ്കാന தெலங்கான ತೆಲಂಗಾಣ তেলেঙ্গানা તેલંગાણા ਤੇਲੰਗਾਨਾ ତେଲଙ୍ଗାନା",
  Ahmedabad:"અમદાવાદ अहमदाबाद അഹമ്മദാബാദ് அகமதாபாத் అహ్మదాబాద్ ಅಹಮದಾಬಾದ್ আহমেদাবাদ ਅਹਿਮਦਾਬਾਦ ଅହମଦାବାଦ",
  Hyderabad:"హైదరాబాద్ हैदराबाद ഹൈദരാബാദ് ஹைதராபாத் ಹೈದರಾಬಾದ್ হায়দরাবাদ હૈદરાબાદ ਹੈਦਰਾਬਾਦ ହାଇଦ୍ରାବାଦ",
  "Tamil Nadu":"தமிழ்நாட तमिलनाड तामिळनाड തമിഴ്നാട తమిళనాడ ತಮಿಳುನಾಡ তামিলনাড় তামিলনাড તમિલનાડ ਤਮਿਲਨਾਡ ତାମିଲନାଡ",
  Karnataka:"ಕರ್ನಾಟಕ कर्नाटक കർണാടക கர்நாடக కర్ణాటక কর্ণাটক કર્ણાટક ਕਰਨਾਟਕ କର୍ଣ୍ଣାଟକ",
  Maharashtra:"महाराष्ट्र മഹാരാഷ്ട്ര மகாராஷ்டிர మహారాష్ట్ర ಮಹಾರಾಷ್ಟ್ರ মহারাষ্ট্র મહારાષ્ટ્ર ਮਹਾਰਾਸ਼ਟਰ ମହାରାଷ୍ଟ୍ର",
  Punjab:"ਪੰਜਾਬ पंजाब പഞ്ചാബ പஞ்சாப పంజాబ ಪಂಜಾಬ পাঞ্জাব પંજાબ ପଞ୍ଜାବ",
  Delhi:"दिल्ली द‍िल्ली ഡൽഹി ദില്ലി டெல்லி ఢిల్లీ ದೆಹಲಿ দিল্লি દિલ્હી ਦਿੱਲੀ ଦିଲ୍ଲୀ",
  Bihar:"बिहार ബിഹാർ பீகார் బీహార్ ಬಿಹಾರ বিহার બિહાર ਬਿਹਾਰ ବିହାର",
  Odisha:"ଓଡ଼ିଶା ओडिशा ओडिश ઓડિશા ওড়িশা",
  "West Bengal":"পশ্চিমবঙ্গ পশ্চিমবংগ बंगाल ബംഗാൾ",
  Manipur:"मणिपुर मणिपूर മണിപ്പൂർ மணிப்பூர் మణిపూర్ ಮಣಿಪುರ মণিপুর મણિપુર ਮਣੀਪੁਰ ମଣିପୁର",
  Haryana:"हरियाणा ਹਰਿਆਣਾ", Goa:"गोवा गोवे", Rajasthan:"राजस्थान રાજસ્થાન",
  Assam:"असम আসাম অসম", Uttarakhand:"उत्तराखंड उत्तराखण्ड", Jharkhand:"झारखंड",
  "Andhra Pradesh":"ఆంధ్రప్రదేశ్ आंध्रप्रदेश आन्ध्रप्रदेश", "Uttar Pradesh":"उत्तरप्रदेश",
  "Madhya Pradesh":"मध्यप्रदेश", Nagaland:"नागालैंड", Tripura:"त्रिपुरा ত্রিপুরা",
  Chennai:"சென்னை चेन्नई", Mumbai:"मुंबई मुम्बई", Bengaluru:"ಬೆಂಗಳೂರು बेंगलुरु",
};
const aliases = new Map(Object.entries(localNames).flatMap(([place,names])=>
  names.normalize("NFC").split(" ").map(alias=>[alias,place.toLowerCase()] as const)));
const localPattern = new RegExp([...aliases.keys()].sort((a,b)=>b.length-a.length).join("|"),"gu");
const otherPlaces = ["delhi","kashmir","ladakh","puducherry","chandigarh","lakshadweep",
  "andaman","nicobar","daman","diu","dadra","mumbai","pune","kolkata","bangalore","bengaluru",
  "surat","warangal","rajkot","vadodara","jaipur","noida","gurgaon","gurugram","patiala",
  "nepal","canada","usa","pakistan","dubai","london","australia","uk","bengal"];
const locations = [...states,...districts,...otherPlaces].map(p=>p.toLowerCase()).sort((a,b)=>b.length-a.length);
const placePattern = new RegExp("\\b(?:"+locations.join("|")+")\\b","g");

export function normalizePlaces(question:string) {
  return question.normalize("NFC").toLowerCase()
    .replace(/(उत्तर|मध्य|आंध्र|ఆంధ్ర)\s+(प्रदेश|ప్రదేశ్)/gu,"$1$2")
    .replace(localPattern,match=>" "+aliases.get(match)+" ")
    .replace(/\btelengana\b/g,"telangana").replace(/\bguj(?:a|e)?rat\b/g,"gujarat")
    .replace(/\bmysore\b/g,"mysuru").replace(/\borissa\b/g,"odisha")
    .replace(/\btamilnadu\b/g,"tamil nadu").replace(/\bkerela\b/g,"kerala")
    .replace(/\s+/g," ").trim();
}
export function mentionedPlaces(question:string) {
  return new Set(normalizePlaces(question).match(placePattern)??[]);
}
export function stateReply(text:string) {
  const place=normalizePlaces(text).replace(/[.?!।]+$/,"").trim();
  const names=[...mentionedPlaces(place)];
  return names.length===1 && (names[0]===place || /^(?:in |i live in |i am in |i am from |from )[^?]+$/.test(place) && place.endsWith(names[0]))?names[0]:null;
}
export function outsideKerala(question:string) {
  const q=normalizePlaces(question);
  if([...mentionedPlaces(q)].some(place=>place!=="kerala" && place!=="ernakulam")) return true;
  // An unrecognized place after "in" must not silently select the default state.
  return /\bin (?!kerala\b|ernakulam\b|india\b|advance\b|form\b|the\b|order\b|time\b|days?\b|years?\b|months?\b|english\b|hindi\b|malayalam\b)[a-z]{3,}/.test(q);
}
