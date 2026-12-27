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
    "ଲାଇସେନ୍ସ|ଡ୍ରାଇଭିଂ|licence|license|driving|dl|laisens|लाइसेंस|लाइसेन्स|ड्राइविंग|लायसन्स|ड्रायव्हिंग|ലൈസൻസ്|ലൈസന്‍സ്|ഡ്രൈവിംഗ്|ஓட்டுநர்|உரிமம்|லைசென்ஸ்|லைசன்ஸ்|లైసెన్స్|డ్రైవింగ్|ಪರವಾನಗಿ|ಲೈಸೆನ್ಸ್|ಚಾಲನಾ|লাইসেন্স|ড্রাইভিং|લાઇસન્સ|લાયસન્સ|ડ્રાઇવિંગ|ਲਾਇਸੈਂਸ|ਲਾਇਸੰਸ|ਡਰਾਈਵਿੰਗ",
  ],
  [
    "income_certificate",
    "income certificate|income|aay praman|aay pramaan|varumana|आय प्रमाण|उत्पन्न|വരുമാന|வருமான|ఆదాయ|ಆದಾಯ|আয়ের|আয় |আয়ের|આવક|ਆਮਦਨ",
  ],
];

/** Words of ours that people often misspell in English letters. */
const spelled: [Service, string[]][] = [
  ["scholarship", ["scholarship", "stipend"]],
  ["licence_renewal", ["licence", "license", "driving"]],
  ["income_certificate", ["income"]],
];

/** How many letters are wrong, missing, extra or swapped between two words. */
function slips(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let fewest = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) fewest = Math.min(fewest, rows[i - 2][j - 2] + 1);
      row.push(fewest);
    }
    rows.push(row);
  }
  return rows[a.length][b.length];
}

/** One slip is forgiven in a word of five letters or more, two in a very long one. */
const near = (word: string, meant: string) => slips(word, meant) <= (meant.length >= 9 ? 2 : 1);

/** "Scolarship", "lisence" or "scholar ship" still say what is needed. */
function misspelled(text: string): Service | null {
  const words = clean(text).match(/[a-z]+/g) ?? [];
  const tried = [...words, ...words.slice(1).map((word, i) => words[i] + word)];
  return (
    spelled.find(([, meant]) =>
      meant.some((one) => tried.some((word) => word.length >= 4 && (near(word, one) || near(word.replace(/s$/, ""), one)))),
    )?.[0] ?? null
  );
}

export const pickService = (text: string) => firstOf(text, services) ?? misspelled(text);

/** Things Marga is sometimes asked for and does not do. Other government services are caught by the refusals. */
export const isOutside = (text: string) =>
  has(
    clean(text),
    "ticket|train|flight|hotel|taxi|weather|movie|song|music|game|cricket|joke|news|recipe|food|pizza|shopping|recharge|loan|टिकट|मौसम|ट्रेन|ടിക്കറ്റ്|കാലാവസ്ഥ|സിനിമ|டிக்கெட்|வானிலை|టికెట్|వాతావరణం|ಟಿಕೆಟ್|ಹವಾಮಾನ|টিকিট|আবহাওয়া|तिकीट|हवामान|ટિકિટ|હવામાન|ਟਿਕਟ|ਮੌਸਮ",
  );

/** A greeting or a call for help is not a failed request: Marga simply asks what is needed. */
export const isGreeting = (text: string) =>
  text.trim().split(/\s+/).length <= 4 &&
  has(
    clean(text),
    "hi|hello|hey|hlo|hai|namaste|namaskar|good morning|good evening|help|नमस्ते|നമസ്കാരം|வணக்கம்|నమస్కారం|ನಮಸ್ಕಾರ|নমস্কার|નમસ્તે|ਸਤ ਸ੍ਰੀ ਅਕਾਲ",
  );

/** Words said to Marga itself: thanks, "who are you?", a greeting. Null when the message is about something else. */
export function smallTalk(text: string): "thanks" | "ai" | "about" | "hello" | null {
  if (text.trim().split(/\s+/).length > 7 || pickService(text)) return null;
  const cleaned = clean(text);
  if (has(cleaned, "thank|thanks|thank you|thankyou|thx|dhanyavad|shukriya|nandri|nanni|धन्यवाद|शुक्रिया|आभार|നന്ദി|நன்றி|ధన్యవాద|ಧನ್ಯವಾದ|ধন্যবাদ|આભાર|ધન્યવાદ|ਧੰਨਵਾਦ|ਸ਼ੁਕਰੀਆ")) return "thanks";
  if (
    has(
      cleaned,
      "are you an ai|are you ai|are you a bot|are you a robot|are you a chatbot|are you human|are you a human|are you a person|are you real|are you chatgpt|are you gemini|क्या तुम एआई|क्या आप एआई|क्या तुम इंसान|क्या आप इंसान|रोबोट|എഐ ആണോ|മനുഷ്യനാണോ|റോബോട്ട്|ரோபோ|நீங்கள் ஏஐ|మీరు ఏఐ|రోబోట్|ನೀವು ಎಐ|ರೋಬೋಟ್|আপনি কি এআই|রোবট|तुम्ही एआय|तुम्ही माणूस|તમે ai|રોબોટ|ਤੁਸੀਂ ਏਆਈ|ਰੋਬੋਟ",
    )
  )
    return "ai";
  if (
    has(
      cleaned,
      "who are you|what are you|your name|what can you do|what do you do|how can you help|can you help|help me|तुम कौन|आप कौन|क्या कर सकत|മദദ്|ആരാണ്|എന്ത് ചെയ്യാൻ|நீ யார்|நீங்கள் யார்|என்ன செய்ய முடியும்|ఎవరు మీరు|మీరు ఎవరు|ఏం చేయగల|ನೀವು ಯಾರು|ಏನು ಮಾಡಬಹುದು|আপনি কে|কী করতে পার|तुम्ही कोण|काय करू शकत|તમે કોણ|શું કરી શક|ਤੁਸੀਂ ਕੌਣ|ਕੀ ਕਰ ਸਕ",
    )
  )
    return "about";
  return isGreeting(text) ? "hello" : null;
}

/** Asking which one, as in "which scholarship is this for?" */
export const asksWhich = (text: string) =>
  has(clean(text), "which|कौन|किस|कोणत|ഏത്|ഏതു|எந்த|ఏ |ఏది|ಯಾವ|কোন|કઈ|કયા|ਕਿਹੜ");

/** Saying that one wants to apply, which is how a new journey is usually begun. */
export const wantsToApply = (text: string) =>
  has(
    clean(text),
    "apply|applying|aplly|aply|appy|need a|need to|want to|want a|new scholarship|अप्लाई|आवेदन|അപേക്ഷ|விண்ணப்ப|దరఖాస్తు|ಅರ್ಜಿ|আবেদন|अर्ज|અરજી|ਅਰਜ਼ੀ",
  );

/** A few loose letters, such as "kd". There is nothing in them to ask the AI about. */
export const isScrap = (text: string) => {
  const only = text.trim();
  return !/\s/.test(only) && (only.length <= 3 || /^[b-df-hj-np-tv-xz]+$/i.test(only));
};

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

export type Topic = "medical" | "test" | "validity" | "days" | "fee" | "where" | "deadline" | "papers" | "eligible" | "next";

const topics: [Topic, string][] = [
  ["medical", "medical|doctor|form 1a|1a|मेडिकल|डॉक्टर|वैद्यकीय|മെഡിക്കൽ|ഡോക്ടർ|மருத்துவ|மெடிக்கல்|మెడికల్|వైద్య|ವೈದ್ಯಕೀಯ|ಮೆಡಿಕಲ್|মেডিকেল|ডাক্তার|તબીબી|મેડિકલ|ਮੈਡੀਕਲ|ਡਾਕਟਰ"],
  ["test", "driving test|road test|test|टेस्ट|परीक्षा|चाचणी|ടെസ്റ്റ്|டெஸ்ட்|தேர்வு|టెస్ట్|పరీక్ష|ಟೆಸ್ಟ್|ಪರೀಕ್ಷೆ|টেস্ট|পরীক্ষা|ટેસ્ટ|પરીક્ષા|ਟੈਸਟ"],
  ["validity", "valid|validity|how old|मान्य|वैध|സാധുത|കാലാവധി|செல்லுபடி|చెల్లుబాటు|గడువు|ಮಾನ್ಯ|ಅವಧಿ|বৈধ|মেয়াদ|માન્ય|ਵੈਧ|ਮਿਆਦ"],
  ["days", "how long|how many days|how much time|kitne din|kitna samay|कितने दिन|कितना समय|किती दिवस|എത്ര ദിവസ|എത്ര നാൾ|எத்தனை நாள்|எவ்வளவு நாள்|ఎన్ని రోజు|ఎంత సమయం|ಎಷ್ಟು ದಿನ|কত দিন|কতদিন|કેટલા દિવસ|ਕਿੰਨੇ ਦਿਨ"],
  ["fee", "fee|fees|cost|price|charge|how much|paisa|शुल्क|फीस|फ़ीस|पैसा|पैसे|फी|ഫീസ്|എത്ര രൂപ|கட்டணம்|ஃபீஸ்|ఫీజు|రుసుము|ಶುಲ್ಕ|ಫೀಸ್|ফি|খরচ|ફી|ਫੀਸ|ਫ਼ੀਸ"],
  ["where", "where|which office|kahan|कहाँ|कहां|कुठे|എവിടെ|எங்கே|எங்கு|ఎక్కడ|ಎಲ್ಲಿ|কোথায়|কোথায়|ક્યાં|ਕਿੱਥੇ"],
  ["deadline", "last date|last day|deadline|by when|aakhri|आखिरी|आख़िरी|अंतिम|शेवटची|അവസാന|கடைசி|చివరి|ಕೊನೆಯ|শেষ|છેલ્લી|ਆਖਰੀ|ਆਖ਼ਰੀ"],
  [
    "eligible",
    "eligible|eligibility|qualify|who can apply|can i apply|am i able|पात्र|योग्यता|അർഹത|അര്‍ഹത|தகுதி|అర్హత|ಅರ್ಹತೆ|যোগ্য|पात्रता|પાત્ર|લાયક|ਯੋਗ",
  ],
  [
    "next",
    "what next|next step|what now|what should i do|what do i do|do first|aage kya|आगे क्या|पहले क्या|अब क्या|क्या करूँ|क्या करूं|ഇനി എന്ത്|ആദ്യം എന്ത്|എന്ത് ചെയ്യണം|என்ன செய்ய வேண்டும்|முதலில் என்ன|ఏం చేయాలి|ఏమి చేయాలి|ఏమి చెయ్యాలి|ಏನು ಮಾಡಬೇಕು|কী করব|কি করব|আগে কী|काय करावे|काय करू|आधी काय|શું કરવું|પહેલાં શું|ਕੀ ਕਰਾਂ|ਪਹਿਲਾਂ ਕੀ",
  ],
  ["papers", "paper|document|what do i need|kagaz|dastavez|दस्तावेज|दस्तावेज़|कागज|काग़ज़|कागदपत्र|रेख|രേഖ|ஆவண|పత్రా|ದಾಖಲೆ|নথি|কাগজ|દસ્તાવેજ|કાગળ|ਕਾਗਜ਼|ਦਸਤਾਵੇਜ਼"],
];
const asking =
  "how|what|which|when|where|who|do i|is|are|can|kya|kitna|kitne|kahan|kab|कितन|कितनी|कहाँ|कहां|कब|कौन|किती|कुठे|कधी|എത്ര|എവിടെ|എന്ത്|എപ്പോ|ഏത്|எவ்வளவு|எத்தனை|எங்கே|என்ன|எப்போ|ఎంత|ఎన్ని|ఎక్కడ|ఏమి|ఏ |ఎప్పుడు|ಎಷ್ಟು|ಎಲ್ಲಿ|ಏನು|ಯಾವ|কত|কোথায়|কোথায়|কী|কি |কবে|કેટલ|ક્યાં|શું|ક્યારે|ਕਿੰਨ|ਕਿੱਥੇ|ਕੀ|ਕਦੋਂ|" +
  // Asking to be told is asking too.
  "explain|describe|tell me|difference|समझा|बताओ|बताइ|समजाव|വിശദീകരി|விளக்க|వివరించ|ವಿವರಿಸ|বুঝিয়ে|સમજાવ|ਸਮਝਾ";

export const isQuestion = (text: string) => text.includes("?") || has(clean(text), asking);

/** "How do I renew my licence?" The plan is the answer. */
export const asksHow = (text: string) =>
  has(
    clean(text),
    "how do i|how can i|how to|kaise|kasa|kashi|eppadi|engane|ela|hege|kivabe|kibhabe|kiven|कैसे|कसे|कसं|कशी|എങ്ങനെ|எப்படி|ఎలా|ಹೇಗೆ|কীভাবে|কিভাবে|કેવી રીતે|કેમ|ਕਿਵੇਂ",
  );

/** "Why?", "can I do it online?" and "is it hard?" want more than the one line about a fee or a test. */
const wantsMore = (text: string) =>
  has(clean(text), "why|mean|means|meaning|online|hard|difficult|easy|क्यों|क्यूँ|मतलब|ऑनलाइन|ऑनलाईन|ഓൺലൈൻ|ஆன்லைன்|ఆన్‌లైన్|ಆನ್‌ಲೈನ್|অনলাইন|ઑનલાઇન|ਆਨਲਾਈਨ");

/** What a question is about. "My licence is not valid any more" is not a question, so it gives null. */
export const asksAbout = (text: string): Topic | null => (isQuestion(text) && !wantsMore(text) ? firstOf(text, topics) : null);

export const isAboutBirth = (text: string) =>
  has(clean(text), "born|birth|dob|janm|जन्म|பிறந்த|பிறப்பு|పుట్టిన|జన్మ|ಹುಟ್ಟಿದ|ಜನ್ಮ|ജനന|ജനിച്ച|জন্ম|જન્મ|ਜਨਮ");
