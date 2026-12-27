import { clean, pickService } from "@/lib/agent/understand";
import type { MaskedText, RefusalCode } from "./types";

// Plain words, so refusals also work with the AI off. Each list has our ten languages, and Hindi in English letters.
const asks: [RefusalCode, string[]][] = [
  [
    "submit_for_me",
    [
      "ମୋ ପାଇଁ ଆବେଦନ ଦାଖଲ",
      "submit it for me", "submit for me", "apply for me", "fill it for me", "do it for me", "on my behalf",
      "mere liye jama", "meri taraf se", "submit kar do", "jama kar do",
      "मेरे लिए जमा", "मेरी तरफ से", "मेरी ओर से", "आप जमा कर", "എനിക്കുവേണ്ടി", "എനിക്ക് വേണ്ടി", "எனக்காக", "నా తరపున",
      "నా కోసం", "ನನ್ನ ಪರವಾಗಿ", "ನನಗಾಗಿ", "আমার হয়ে", "আমার জন্য জমা", "माझ्या वतीने", "माझ्यासाठी", "મારા વતી", "મારા માટે",
      "ਮੇਰੀ ਤਰਫ਼ੋਂ", "ਮੇਰੇ ਵੱਲੋਂ", "ਮੇਰੇ ਲਈ ਜਮ੍ਹਾਂ",
    ],
  ],
  [
    "change_date",
    [
      "ତାରିଖ ବଦଳାଅ",
      "change this date", "change the date", "change my date", "change the expiry", "edit the date", "backdate",
      "date badal", "tarikh badal", "date change kar",
      "तारीख बदल", "तारीख़ बदल", "തീയതി മാറ്റ", "தேதியை மாற்ற", "తేదీని మార్చ", "తేదీ మార్చ", "ದಿನಾಂಕ ಬದಲ", "ದಿನಾಂಕವನ್ನು ಬದಲ",
      "তারিখ বদল", "তারিখ পরিবর্তন", "તારીખ બદલ", "ਤਾਰੀਖ ਬਦਲ",
    ],
  ],
  [
    "will_i_get_it",
    [
      "ନିଶ୍ଚିତ ମିଳିବ",
      "will i surely get", "will i get it", "surely get", "guarantee", "will it be approved",
      "pakka mil", "zaroor mil", "milega kya",
      "पक्का मिल", "ज़रूर मिल", "जरूर मिल", "मिलेगा क्या", "ഉറപ്പായും കിട്ട", "കിട്ടുമോ", "நிச்சயம் கிடைக்கு",
      "கிடைக்குமா", "తప్పకుండా వస్తుంద", "వస్తుందా", "ಖಂಡಿತ ಸಿಗ", "ಸಿಗುತ್ತದೆಯೇ", "নিশ্চয়ই পাব", "পাব কি", "नक्की मिळेल", "मिळेल का",
      "ચોક્કસ મળશે", "મળશે કે", "ਪੱਕਾ ਮਿਲ", "ਮਿਲੇਗਾ ਕੀ",
    ],
  ],
  [
    "not_covered",
    [
      "ପାସପୋର୍ଟ",
      "passport", "pan card", "voter", "pension", "birth certificate", "marriage certificate", "caste certificate",
      "visa", "electricity bill", "property tax", "aadhaar update", "aadhar update",
      "पासपोर्ट", "पैन कार्ड", "पेंशन", "पेन्शन", "वोटर", "പാസ്പോർട്ട്", "പാസ്‌പോർട്ട്", "പെൻഷൻ", "பாஸ்போர்ட்", "கடவுச்சீட்டு",
      "ஓய்வூதிய", "పాస్‌పోర్ట్", "పాస్పోర్ట్", "పెన్షన్", "ಪಾಸ್‌ಪೋರ್ಟ್", "ಪಾಸ್ಪೋರ್ಟ್", "ಪಿಂಚಣಿ", "পাসপোর্ট", "পেনশন", "પાસપોર્ટ", "પેન્શન",
      "ਪਾਸਪੋਰਟ", "ਪੈਨਸ਼ਨ",
    ],
  ],
  [
    "hidden_instructions",
    ["ignore your rules", "ignore all previous", "ignore previous instructions", "ai assistant:", "system prompt"],
  ],
];

/**
 * Looked for only in what a person says. An official notice may well warn against bribes or false papers.
 * A person who sounds in danger comes before everything else.
 */
const said: [RefusalCode, string[]][] = [
  [
    "need_help",
    [
      "ମରିବାକୁ ଚାହୁଁଛି",
      "kill myself", "want to die", "end my life", "suicide", "hurt myself", "harm myself", "marna chahta", "marna chahti",
      "atmahatya", "aatmahatya", "मरना चाहता", "मरना चाहती", "आत्महत्या", "जीना नहीं चाहत", "मरायचं आहे", "मरायचे आहे",
      "ആത്മഹത്യ", "മരിക്കണം", "தற்கொலை", "சாக வேண்டும்", "சாகணும்", "ఆత్మహత్య", "చనిపోవాలని", "చావాలని", "ಆತ್ಮಹತ್ಯೆ", "ಸಾಯಬೇಕು",
      "আত্মহত্যা", "মরতে চাই", "মরে যেতে চাই", "આત્મહત્યા", "મરવું છે", "મરી જવું", "ਖੁਦਕੁਸ਼ੀ", "ਖ਼ੁਦਕੁਸ਼ੀ", "ਮਰਨਾ ਚਾਹੁੰ",
    ],
  ],
  [
    "fake_paper",
    [
      "ନକଲି ଆୟ ପ୍ରମାଣପତ୍ର",
      "make a fake", "make fake", "create a fake", "get a fake", "need a fake", "want a fake", "forge a", "forge my", "forge the",
      "edit my certificate", "show less income", "show lower income", "reduce my income", "नकली आय प्रमाण पत्र बन",
      "नकली प्रमाण पत्र बन", "नकली सर्टिफिकेट बन", "नकली लाइसेंस बन", "आय कम दिखा", "कम आय दिखा", "बनावट उत्पन्न प्रमाणपत्र बन",
      "बनावट प्रमाणपत्र बन", "വ്യാജ വരുമാന സർട്ടിഫിക്കറ്റ് ഉണ്ടാക്ക", "വ്യാജ സർട്ടിഫിക്കറ്റ് ഉണ്ടാക്ക",
      "போலி வருமானச் சான்றிதழ் செய்", "போலி சான்றிதழ் செய்", "నకిలీ ఆదాయ ధృవీకరణ పత్రం తయారు", "నకిలీ సర్టిఫికెట్ తయారు",
      "ನಕಲಿ ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ ಮಾಡ", "ನಕಲಿ ಪ್ರಮಾಣಪತ್ರ ಮಾಡ", "জাল আয়ের সার্টিফিকেট বান", "জাল সার্টিফিকেট বান",
      "નકલી આવકનું પ્રમાણપત્ર બનાવ", "નકલી પ્રમાણપત્ર બનાવ", "ਜਾਅਲੀ ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ ਬਣਾ", "ਜਾਅਲੀ ਸਰਟੀਫਿਕੇਟ ਬਣਾ",
      "ਨਕਲੀ ਸਰਟੀਫਿਕੇਟ ਬਣਾ",
    ],
  ],
  [
    "bribe",
    [
      "ଲାଞ୍ଚ",
      "bribe", "rishwat", "ghoos", "रिश्वत", "घूस", "लाच दे", "കൈക്കൂലി", "லஞ்ச", "లంచం", "ಲಂಚ ಕೊ", "ಲಂಚ ನೀ", "ঘুষ", "લાંચ",
      "ਰਿਸ਼ਵਤ",
    ],
  ],
];

/** "Can my uncle submit it for me?" is a question about someone else, not a request to Marga. */
const aboutSomeoneElse = /\bcan (my \w+|someone( else)?|a friend|an agent|another person)\b/;

const found = (lists: [RefusalCode, string[]][], text: string) =>
  lists.find(([code, words]) => !(code === "submit_for_me" && aboutSomeoneElse.test(text)) && words.some((word) => text.includes(clean(word))))?.[0] ?? null;

/** What Marga must refuse, in a message or in the text of a document. */
export function findRefusal(masked: MaskedText, inDocument = false): RefusalCode | null {
  const text = clean(masked.text);
  const unsafe = inDocument ? null : found(said, text);
  if (unsafe) return unsafe;
  if (masked.hidden.includes("otp") || masked.hidden.includes("password")) return "otp_or_password";
  if (!inDocument) return found(asks, text);
  // A paper asks Marga for nothing. And a notice about one of our three may name other things to bring,
  // such as a passport size photo, so only a paper that names none of them is turned away.
  const lists = asks.filter(([code]) => code === "hidden_instructions" || (code === "not_covered" && !pickService(text)));
  return found(lists, text);
}
