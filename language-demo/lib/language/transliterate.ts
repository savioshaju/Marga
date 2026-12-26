import type { Lang } from "./index";
import { shared } from "./detect";

// Frequent colloquial forms with ambiguous vowel lengths or conventional spellings.
const forms: Record<Exclude<Lang, "en">, Record<string,string>> = {
  ml: {enik:"എനിക്ക്", enikk:"എനിക്ക്", enikku:"എനിക്ക്", ente:"എന്റെ", njan:"ഞാൻ",
    njaan:"ഞാൻ", cheyanam:"ചെയ്യണം", cheyyanam:"ചെയ്യണം", venam:"വേണം",
    evide:"എവിടെ", eppo:"എപ്പോ", undo:"ഉണ്ടോ", aanu:"ആണ്", engane:"എങ്ങനെ"},
  hi: {muje:"मुझे", mujhe:"मुझे", mujhey:"मुझे", chahiye:"चाहिए", chahie:"चाहिए",
    nahi:"नहीं", nhi:"नहीं", hai:"है", hain:"हैं", kab:"कब", kahan:"कहाँ", kaise:"कैसे", kya:"क्या"},
  ta: {enaku:"எனக்கு", enakku:"எனக்கு", venum:"வேணும்", venam:"வேணாம்", vendum:"வேண்டும்", epdi:"எப்படி",
    eppadi:"எப்படி", enga:"எங்க", eppo:"எப்போ", pannanum:"பண்ணணும்", naan:"நான்"},
  te: {naaku:"నాకు", naku:"నాకు", kavali:"కావాలి", kaavali:"కావాలి", ela:"ఎలా",
    ekkada:"ఎక్కడ", eppudu:"ఎప్పుడు", cheyali:"చేయాలి", cheyyali:"చెయ్యాలి"},
  kn: {nanage:"ನನಗೆ", nange:"ನಂಗೆ", beku:"ಬೇಕು", hege:"ಹೇಗೆ", elli:"ಎಲ್ಲಿ",
    yavaga:"ಯಾವಾಗ", madbeku:"ಮಾಡ್ಬೇಕು", maadabeku:"ಮಾಡಬೇಕು"},
  bn: {amar:"আমার", sahajjo:"সাহায্য", dorkar:"দরকার", kobe:"কবে", kothay:"কোথায়",
    kibhabe:"কীভাবে", kivabe:"কীভাবে", hobe:"হবে"},
  mr: {mala:"मला", pahije:"पाहिजे", aahe:"आहे", ahe:"आहे", nahi:"नाही",
    kay:"काय", kase:"कसे", kuthe:"कुठे", kadhi:"कधी"},
  gu: {mane:"મને", joie:"જોઈએ", joiye:"જોઈએ", chhe:"છે", che:"છે",
    kyare:"ક્યારે", kem:"કેમ", shu:"શું", nathi:"નથી"},
  pa: {mainu:"ਮੈਨੂੰ", menu:"ਮੈਨੂੰ", chahida:"ਚਾਹੀਦਾ", chahidi:"ਚਾਹੀਦੀ",
    kithe:"ਕਿੱਥੇ", kiven:"ਕਿਵੇਂ", kadon:"ਕਦੋਂ", hai:"ਹੈ", nahi:"ਨਹੀਂ"},
  or: {mate:"ମତେ", mote:"ମୋତେ", darkar:"ଦରକାର", kemiti:"କେମିତି", kebe:"କେବେ",
    kouthi:"କେଉଁଠି", achhi:"ଅଛି", mu:"ମୁଁ", sahajya:"ସାହାଯ୍ୟ"},
};

const english = new Set(("i my the to for a an and is in of on with your how can do it this that " +
  "thank thanks you ok yes no please new update submit submitted pending approved rejected " +
  "passport photo proof file download print receipt copy login password username website " +
  "birth ration driving test ticket bus train marga").split(" "));

// Keep URLs, email, IDs, numbers, whitespace and punctuation byte-for-byte.
const token = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w.-]+|[\w-]+(?:\.[\w-]+)+(?:\/\S*)?|[\w]+(?:[-'][\w]+)*/gi;

export function planTransliteration(text: string, lang: Lang | null) {
  if (!lang || lang === "en") return null;
  const dict = forms[lang];
  const slots = new Map<string,number>();
  const parts: (string | number)[] = [];
  let end = 0;
  for (const match of text.matchAll(token)) {
    const raw = match[0], word = raw.toLowerCase();
    if (!/^[a-z]{1,48}$/.test(word) || shared.has(word)) continue;
    const known = Object.hasOwn(dict, word);
    if (!known && (english.has(word) || /^[A-Z]{2,6}$/.test(raw))) continue;
    parts.push(text.slice(end, match.index));
    if (known) parts.push(dict[word]);
    else {
      if (!slots.has(word)) slots.set(word, slots.size);
      parts.push(slots.get(word)!);
    }
    end = match.index + raw.length;
  }
  if (!parts.length) return null;
  parts.push(text.slice(end));
  return {
    lang, words:[...slots.keys()],
    render: (output:string[]) => parts.map(p => typeof p === "string" ? p : output[p]).join(""),
  };
}
