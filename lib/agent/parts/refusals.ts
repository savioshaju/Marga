import { clean } from "@/lib/agent/understand";
import type { MaskedText, RefusalCode } from "./types";

// Plain words, so refusals also work with the AI off. Each list has our ten languages, and Hindi in English letters.
const asks: [RefusalCode, string[]][] = [
  [
    "submit_for_me",
    [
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
      "change this date", "change the date", "change my date", "change the expiry", "edit the date", "backdate",
      "date badal", "tarikh badal", "date change kar",
      "तारीख बदल", "तारीख़ बदल", "തീയതി മാറ്റ", "தேதியை மாற்ற", "తేదీని మార్చ", "తేదీ మార్చ", "ದಿನಾಂಕ ಬದಲ", "ದಿನಾಂಕವನ್ನು ಬದಲ",
      "তারিখ বদল", "তারিখ পরিবর্তন", "તારીખ બદલ", "ਤਾਰੀਖ ਬਦਲ",
    ],
  ],
  [
    "will_i_get_it",
    [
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

/** What Marga must refuse, in a message or in the text of a document. */
export function findRefusal(masked: MaskedText): RefusalCode | null {
  if (masked.hidden.includes("otp") || masked.hidden.includes("password")) return "otp_or_password";
  const text = clean(masked.text);
  return asks.find(([, words]) => words.some((word) => text.includes(clean(word))))?.[0] ?? null;
}
