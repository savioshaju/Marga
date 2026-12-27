import type { DocType } from "./parts/types";

export type ScamSign =
  | "asks_secret"
  | "personal_payment"
  | "asks_money"
  | "promises_money"
  | "address_unknown"
  | "pushes_to_hurry";

/** A form is looked at for signs of fraud before anything on it is used. */
export const isForm = (docType: DocType) => ["form_1", "form_1a", "form_2", "other_form"].includes(docType);

const secret = String.raw`(?:\b(?:otp|cvv|passcode|password|pin(?!\s*code)|card (?:number|details)|bank details|(?:bank )?account (?:number|details))\b|ओटीपी|पासवर्ड|ഒടിപി|പാസ്‌വേഡ്|ஓடிபி|ఓటీపీ|ಒಟಿಪಿ|ওটিপি|ઓટીપી|ਓਟੀਪੀ)`;
const amount = String.raw`(?:(?:₹|\brs\.?|\binr)\s*\d[\d,]*|\b\d[\d,]*\s*(?:rupees?|rs\b|\/-))`;
const fee = String.raw`\b(?:processing|registration|release|verification|clearance|activation) (?:fee|charges?)\b`;

/** The signs that a message someone was sent is a trick, in plain words so that they are found at once. */
const patterns: [ScamSign, RegExp[]][] = [
  [
    "asks_secret",
    [
      new RegExp(String.raw`\b(?:share|send|give|tell|enter|type|verify|confirm|update|forward|reply with|ask(?:s|ed|ing)? (?:me )?for)\b[^.?!\n]{0,40}${secret}`),
      new RegExp(String.raw`${secret}[^.?!\n]{0,30}(?:भेज|बताएं|बताओ|बताइए|साझा|कळवा|पाठवा|അയയ്ക്ക|അയക്ക|പറയൂ|പങ്കിട|அனுப்ப|சொல்ல|பகிர|పంప|చెప్ప|ಕಳುಹಿಸ|ತಿಳಿಸ|পাঠা|বলুন|મોકલ|કહો|ਭੇਜ|ਦੱਸੋ)`),
    ],
  ],
  [
    "personal_payment",
    [
      // A payment id has no dot after the @, as an email address has.
      /[a-z0-9._-]{2,}@[a-z]{2,}(?![a-z])(?![a-z0-9_-]*\.[a-z])/,
      /(?:pay|send|transfer|gpay|google pay|phonepe|paytm)[^.\n]{0,40}(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/,
    ],
  ],
  [
    "asks_money",
    [
      new RegExp(String.raw`\b(?:pay|send|transfer|deposit)\b[^?!\n]{0,30}(?:${amount}|${fee}|\bmoney\b)`),
      new RegExp(fee),
      /(?:₹|रुपये|रुपया|पैसे)[^?!\n]{0,25}(?:भेज|भरें|भरो|भरा|जमा कर|चुका|भुगतान|पाठव)/,
      /(?:₹|രൂപ|പണം)[^?!\n]{0,25}(?:അടയ്ക്ക|അടക്ക|അയയ്ക്ക|അയക്ക)/,
      /(?:₹|ரூபாய்|பணம்)[^?!\n]{0,25}(?:செலுத்த|அனுப்ப|கட்ட)/,
      /(?:₹|రూపాయ|డబ్బు)[^?!\n]{0,25}(?:చెల్లించ|పంప|కట్ట)/,
      /(?:₹|ರೂಪಾಯಿ|ಹಣ)[^?!\n]{0,25}(?:ಪಾವತಿಸ|ಕಳುಹಿಸ|ಕಟ್ಟ)/,
      /(?:₹|টাকা)[^?!\n]{0,25}(?:পাঠা|জমা|দিন)/,
      /(?:₹|રૂપિયા|પૈસા)[^?!\n]{0,25}(?:મોકલ|ભર|ચૂકવ)/,
      /(?:₹|ਰੁਪਏ|ਪੈਸੇ)[^?!\n]{0,25}(?:ਭੇਜ|ਭਰੋ|ਜਮ੍ਹਾਂ)/,
    ],
  ],
  [
    "promises_money",
    [
      /\b(?:you(?: have|'ve)? won|winner|lottery|prize|cash ?back|reward|jackpot|refund|approved|sanctioned|selected|shortlisted)\b/,
      /लॉटरी|इनाम|बक्षीस|जीते|मंज़ूर|स्वीकृत|ലോട്ടറി|സമ്മാനം|അനുവദിച്ച|பரிசு|லாட்டரி|లాటరీ|బహుమతి|ಬಹುಮಾನ|ಲಾಟರಿ|লটারি|পুরস্কার|ઇનામ|લોટરી|ਇਨਾਮ|ਲਾਟਰੀ/,
    ],
  ],
  [
    "address_unknown",
    [
      /\b(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd|goo\.gl|wa\.me)\//,
      /https?:\/\/(?![^\s/]*\.(?:gov|nic)\.in(?![a-z.]))\S+/,
      /\.apk\b|\binstall (?:this|the|our|an?) app\b|\b(?:click|open|tap)(?: on)? (?:this|the|below) link\b|लिंक पर क्लिक|ലിങ്കിൽ ക്ലിക്ക്/,
    ],
  ],
  [
    "pushes_to_hurry",
    [
      /\bwithin \d+ ?(?:minutes?|mins?|hours?|hrs?)\b|\b(?:immediately|urgent(?:ly)?|act now|last chance|today only|expires? today|right now)\b/,
      /\b(?:will be|is|gets?) (?:blocked|suspended|cancelled|canceled|disconnected|deactivated)\b/,
      /तुरंत|तुरन्त|आज ही|बंद हो जाएगा|ताबडतोब|त्वरित|ഉടൻ|ഉടനെ|ഇന്ന് തന്നെ|உடனே|உடனடியாக|వెంటనే|ತಕ್ಷಣ|এখনই|অবিলম্বে|તાત્કાલિક|તરત જ|ਤੁਰੰਤ/,
    ],
  ],
];

/** Signs that hardly ever come up when a person only says what they need. */
const telling: ScamSign[] = ["asks_secret", "personal_payment", "address_unknown"];

/**
 * Looks at what was typed or said. "warn" means it is a trick as far as plain code can see. "doubtful" means
 * one thing in it is odd, so the AI reads the whole of it. A person's own question about a fee is neither.
 */
export function readScam(text: string): { verdict: "warn" | "doubtful" | "no"; signs: ScamSign[] } {
  const low = text.toLowerCase();
  const signs = patterns.filter(([, forms]) => forms.some((form) => form.test(low))).map(([sign]) => sign);
  const odd = signs.some((sign) => telling.includes(sign));
  const bait = signs.includes("promises_money") && signs.includes("asks_money");
  if (bait || (odd && signs.length >= 2)) return { verdict: "warn", signs };
  const isLong = text.trim().split(/\s+/).length >= 5;
  return { verdict: isLong && (odd || signs.length >= 2) ? "doubtful" : "no", signs };
}
