import type { Service } from "./parts/types";

/** Some Indian letters can be typed in two ways. This gives every word one form, so words can be compared. */
export const clean = (text: string) => text.normalize("NFC").replace(/[\u200C\u200D]/g, "").toLowerCase();

/**
 * Plain code that finds what a message is about, in ten languages, so Marga works without any AI.
 * Words in English letters must match whole words. Indian words take endings, so their stem may stand anywhere.
 */
function has(text: string, list: string): boolean {
  return list.split("|").some((entry) => {
    const word = clean(entry.trim());
    return /^[a-z0-9]/.test(word) ? new RegExp(`\\b${word}s?\\b`).test(text) : text.includes(word);
  });
}

/** The first list that has a word from the text wins. */
function firstOf<Name extends string>(text: string, lists: [Name, string][]): Name | null {
  const cleaned = clean(text);
  return lists.find(([, list]) => has(cleaned, list))?.[0] ?? null;
}

// A scholarship also needs an income certificate, so it is looked for first.
const services: [Service, string][] = [
  [
    "scholarship",
    "scholarship|stipend|chatravritti|chhatravritti|vazifa|छात्रवृत्ति|स्कॉलरशिप|शिष्यवृत्ती|സ്കോളർഷിപ്പ്|സ്കോളര്‍ഷിപ്പ്|உதவித்தொகை|ஸ்காலர்ஷிப்|స్కాలర్షిప్|ఉపకార వేతన|ವಿದ್ಯಾರ್ಥಿವೇತನ|ಸ್ಕಾಲರ್ಶಿಪ್|স্কলারশিপ|বৃত্তি|શિષ્યવૃત્તિ|સ્કોલરશિપ|ਵਜ਼ੀਫ਼|ਵਜ਼ੀਫ|ਸਕਾਲਰਸ਼ਿਪ",
  ],
  [
    "licence_renewal",
    "licence|license|driving|dl|laisens|लाइसेंस|लाइसेन्स|ड्राइविंग|लायसन्स|ड्रायव्हिंग|ലൈസൻസ്|ലൈസന്‍സ്|ഡ്രൈവിംഗ്|ஓட்டுநர்|உரிமம்|லைசென்ஸ்|லைசன்ஸ்|లైసెన్స్|డ్రైవింగ్|ಪರವಾನಗಿ|ಲೈಸೆನ್ಸ್|ಚಾಲನಾ|লাইসেন্স|ড্রাইভিং|લાઇસન્સ|લાયસન્સ|ડ્રાઇવિંગ|ਲਾਇਸੈਂਸ|ਲਾਇਸੰਸ|ਡਰਾਈਵਿੰਗ",
  ],
  [
    "income_certificate",
    "income certificate|income|aay praman|aay pramaan|varumana|आय प्रमाण|उत्पन्न|വരുമാന|வருமான|ఆదాయ|ಆದಾಯ|আয়ের|আয় |আয়ের|આવક|ਆਮਦਨ",
  ],
];

export const pickService = (text: string) => firstOf(text, services);

export const pickPlace = (text: string) =>
  firstOf<"IN-KL" | "other">(text, [
    ["IN-KL", "kerala|keralam|केरल|केरळ|കേരള|கேரள|కేరళ|ಕೇರಳ|কেরল|কেরালা|કેરળ|કેરલ|ਕੇਰਲ"],
    [
      "other",
      "tamil nadu|karnataka|andhra|telangana|maharashtra|gujarat|punjab|west bengal|bengal|bihar|uttar pradesh|madhya pradesh|rajasthan|odisha|assam|delhi|goa|haryana|jharkhand|chhattisgarh|uttarakhand|himachal",
    ],
  ]);

/** "Not sure" holds a "no" in many languages, and "no" often holds a "yes", so the order matters. */
export const yesOrNo = (text: string) =>
  text.trim().split(/\s+/).length > 4
    ? null
    : firstOf<"not_sure" | "no" | "yes">(text, [
        [
          "not_sure",
          "not sure|do not know|don't know|dont know|maybe|pata nahi|पता नहीं|माहीत नाही|माहित नाही|അറിയില്ല|தெரியாது|தெரியவில்லை|తెలియదు|ಗೊತ್ತಿಲ್ಲ|জানি না|ખબર નથી|ਪਤਾ ਨਹੀਂ",
        ],
        ["no", "no|not|do not have|don't have|dont have|nahi|nahin|illa|नहीं|नाही|ഇല്ല|அல்ல|இல்லை|లేదు|లేవు|ಇಲ್ಲ|না|নেই|નથી|ના|ਨਹੀਂ"],
        ["yes", "yes|yeah|ok|haan|han|ji|undu|हाँ|हां|जी|होय|हो|आहे|ഉണ്ട്|അതെ|ஆம்|ஆமா|இருக்க|உள்ளது|అవును|ఉంది|ಹೌದು|ಇದೆ|হ্যাঁ|আছে|હા|છે|ਹਾਂ|ਹੈ"],
      ]);

export type Topic = "medical" | "test" | "validity" | "days" | "fee" | "where" | "deadline" | "papers";

const topics: [Topic, string][] = [
  ["medical", "medical|doctor|form 1a|1a|मेडिकल|डॉक्टर|वैद्यकीय|മെഡിക്കൽ|ഡോക്ടർ|மருத்துவ|மெடிக்கல்|మెడికల్|వైద్య|ವೈದ್ಯಕೀಯ|ಮೆಡಿಕಲ್|মেডিকেল|ডাক্তার|તબીબી|મેડિકલ|ਮੈਡੀਕਲ|ਡਾਕਟਰ"],
  ["test", "driving test|road test|test|टेस्ट|परीक्षा|चाचणी|ടെസ്റ്റ്|டெஸ்ட்|தேர்வு|టెస్ట్|పరీక్ష|ಟೆಸ್ಟ್|ಪರೀಕ್ಷೆ|টেস্ট|পরীক্ষা|ટેસ્ટ|પરીક્ષા|ਟੈਸਟ"],
  ["validity", "valid|validity|how old|मान्य|वैध|സാധുത|കാലാവധി|செல்லுபடி|చెల్లుబాటు|గడువు|ಮಾನ್ಯ|ಅವಧಿ|বৈধ|মেয়াদ|માન્ય|ਵੈਧ|ਮਿਆਦ"],
  ["days", "how long|how many days|how much time|kitne din|kitna samay|कितने दिन|कितना समय|किती दिवस|എത്ര ദിവസ|എത്ര നാൾ|எத்தனை நாள்|எவ்வளவு நாள்|ఎన్ని రోజు|ఎంత సమయం|ಎಷ್ಟು ದಿನ|কত দিন|কতদিন|કેટલા દિવસ|ਕਿੰਨੇ ਦਿਨ"],
  ["fee", "fee|fees|cost|price|charge|how much|paisa|शुल्क|फीस|फ़ीस|पैसा|पैसे|फी|ഫീസ്|എത്ര രൂപ|கட்டணம்|ஃபீஸ்|ఫీజు|రుసుము|ಶುಲ್ಕ|ಫೀಸ್|ফি|খরচ|ફી|ਫੀਸ|ਫ਼ੀਸ"],
  ["where", "where|which office|kahan|कहाँ|कहां|कुठे|എവിടെ|எங்கே|எங்கு|ఎక్కడ|ಎಲ್ಲಿ|কোথায়|কোথায়|ક્યાં|ਕਿੱਥੇ"],
  ["deadline", "last date|last day|deadline|by when|aakhri|आखिरी|आख़िरी|अंतिम|शेवटची|അവസാന|கடைசி|చివరి|ಕೊನೆಯ|শেষ|છેલ્લી|ਆਖਰੀ|ਆਖ਼ਰੀ"],
  ["papers", "paper|document|what do i need|kagaz|dastavez|दस्तावेज|दस्तावेज़|कागज|काग़ज़|रेख|രേഖ|ஆவண|పత్రా|ದಾಖಲೆ|নথি|কাগজ|દસ્તાવેજ|કાગળ|ਕਾਗਜ਼|ਦਸਤਾਵੇਜ਼"],
];
const asking =
  "how|what|which|when|where|who|do i|is|are|can|kya|kitna|kitne|kahan|kab|कितन|कितनी|कहाँ|कहां|कब|कौन|किती|कुठे|कधी|എത്ര|എവിടെ|എന്ത്|എപ്പോ|ഏത്|எவ்வளவு|எத்தனை|எங்கே|என்ன|எப்போ|ఎంత|ఎన్ని|ఎక్కడ|ఏమి|ఏ |ఎప్పుడు|ಎಷ್ಟು|ಎಲ್ಲಿ|ಏನು|ಯಾವ|কত|কোথায়|কোথায়|কী|কি |কবে|કેટલ|ક્યાં|શું|ક્યારે|ਕਿੰਨ|ਕਿੱਥੇ|ਕੀ|ਕਦੋਂ";

export const isQuestion = (text: string) => text.includes("?") || has(clean(text), asking);

/** "How do I renew my licence?" The plan is the answer. */
export const asksHow = (text: string) =>
  has(
    clean(text),
    "how do i|how can i|how to|kaise|kasa|kashi|eppadi|engane|ela|hege|kivabe|kibhabe|kiven|कैसे|कसे|कसं|कशी|എങ്ങനെ|எப்படி|ఎలా|ಹೇಗೆ|কীভাবে|কিভাবে|કેવી રીતે|કેમ|ਕਿਵੇਂ",
  );

/** What a question is about. "My licence is not valid any more" is not a question, so it gives null. */
export const asksAbout = (text: string): Topic | null => (isQuestion(text) ? firstOf(text, topics) : null);

export const isAboutBirth = (text: string) =>
  has(clean(text), "born|birth|dob|janm|जन्म|பிறந்த|பிறப்பு|పుట్టిన|జన్మ|ಹುಟ್ಟಿದ|ಜನ್ಮ|ജനന|ജനിച്ച|জন্ম|જન્મ|ਜਨਮ");
