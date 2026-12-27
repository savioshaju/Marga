import type { Lang } from "./index";
import variants from "./variants.json";
import { shared } from "./detect";

// Frequent colloquial forms with ambiguous vowel lengths or conventional spellings.
const forms: Record<Exclude<Lang, "en">, Record<string,string>> = {
  ml: {enik:"എനിക്ക്", enikk:"എനിക്ക്", enikku:"എനിക്ക്", ente:"എന്റെ", njan:"ഞാൻ",
    njaan:"ഞാൻ", cheyanam:"ചെയ്യണം", cheyyanam:"ചെയ്യണം", venam:"വേണം",
    evide:"എവിടെ", eppo:"എപ്പോ", undo:"ഉണ്ടോ", aanu:"ആണ്", engane:"എങ്ങനെ",
    evideya:"എവിടെയാ", evideyaa:"എവിടെയാ", evideyaanu:"എവിടെയാണ്", evideyanu:"എവിടെയാണ്",
    enganeya:"എങ്ങനെയാ", enganeyaa:"എങ്ങനെയാ", enganeyaanu:"എങ്ങനെയാണ്", enganeyanu:"എങ്ങനെയാണ്",
    aanuallo:"ആണല്ലോ", aano:"ആണോ", entha:"എന്താ", enthu:"എന്ത്", enthaanu:"എന്താണ്",
    eppol:"എപ്പോൾ", ethra:"എത്ര", cheyyan:"ചെയ്യാൻ", cheythu:"ചെയ്തു",
    cheyyenda:"ചെയ്യേണ്ട", cheyyam:"ചെയ്യാം", cheyyumo:"ചെയ്യുമോ", cheyyanamennu:"ചെയ്യണമെന്ന്",
    kittumo:"കിട്ടുമോ", kittum:"കിട്ടും", pattumo:"പറ്റുമോ", parayamo:"പറയാമോ",
    veno:"വേണോ", venda:"വേണ്ട", illa:"ഇല്ല", undu:"ഉണ്ട്", ippo:"ഇപ്പോ",
    naale:"നാളെ", innu:"ഇന്ന്", ithu:"ഇത്", athu:"അത്", njangal:"ഞങ്ങൾ", ningal:"നിങ്ങൾ",
    ithinu:"ഇതിന്", cheyyendathu:"ചെയ്യേണ്ടത്", evidennu:"എവിടെന്ന്", pakshe:"പക്ഷേ", sahaayam:"സഹായം"},
  hi: {muje:"मुझे", mujhe:"मुझे", mujhey:"मुझे", chahiye:"चाहिए", chahie:"चाहिए",
    nahi:"नहीं", nhi:"नहीं", hai:"है", hain:"हैं", kab:"कब", kahan:"कहाँ", kaise:"कैसे", kya:"क्या",
    main:"मैं", mein:"में", hoon:"हूँ", mujhko:"मुझको", mera:"मेरा",
    meri:"मेरी", mere:"मेरे", kaun:"कौन", kyun:"क्यों", chahte:"चाहते", karu:"करूँ",
    karna:"करना", karun:"करूँ", karenge:"करेंगे", karein:"करें", kijiye:"कीजिए",
    bataiye:"बताइए", milega:"मिलेगा", sakta:"सकता", sakti:"सकती", aap:"आप", aapko:"आपको",
    kitna:"कितना", kitne:"कितने", kitni:"कितनी", ka:"का",
    ko:"को", ke:"के", ki:"की", se:"से", aur:"और", bhi:"भी", abhi:"अभी", zaroori:"ज़रूरी"},
  ta: {enaku:"எனக்கு", enakku:"எனக்கு", venum:"வேணும்", venam:"வேணாம்", vendum:"வேண்டும்", epdi:"எப்படி",
    eppadi:"எப்படி", enga:"எங்க", eppo:"எப்போ", pannanum:"பண்ணணும்", naan:"நான்",
    unga:"உங்க", sollunga:"சொல்லுங்க", enna:"என்ன", irukku:"இருக்கு", illai:"இல்லை", neenga:"நீங்க"},
  te: {naaku:"నాకు", naku:"నాకు", kavali:"కావాలి", kaavali:"కావాలి", ela:"ఎలా",
    ekkada:"ఎక్కడ", eppudu:"ఎప్పుడు", cheyali:"చేయాలి", cheyyali:"చెయ్యాలి",
    cheppandi:"చెప్పండి", nenu:"నేను", enti:"ఏంటి", undi:"ఉంది", ledu:"లేదు", meeru:"మీరు"},
  kn: {nanage:"ನನಗೆ", nange:"ನಂಗೆ", beku:"ಬೇಕು", hege:"ಹೇಗೆ", elli:"ಎಲ್ಲಿ",
    yavaga:"ಯಾವಾಗ", madbeku:"ಮಾಡ್ಬೇಕು", maadabeku:"ಮಾಡಬೇಕು", eshtu:"ಎಷ್ಟು", heli:"ಹೇಳಿ",
    kodi:"ಕೊಡಿ", nanna:"ನನ್ನ", naanu:"ನಾನು", illa:"ಇಲ್ಲ", ide:"ಇದೆ"},
  bn: {amar:"আমার", sahajjo:"সাহায্য", dorkar:"দরকার", kobe:"কবে", kothay:"কোথায়",
    kibhabe:"কীভাবে", kivabe:"কীভাবে", hobe:"হবে", ami:"আমি", amake:"আমাকে", ache:"আছে",
    chai:"চাই", bolun:"বলুন", korte:"করতে", lagbe:"লাগবে"},
  mr: {mala:"मला", pahije:"पाहिजे", aahe:"आहे", ahe:"आहे", nahi:"नाही",
    kay:"काय", kase:"कसे", kuthe:"कुठे", kadhi:"कधी", majha:"माझा", majhi:"माझी",
    milel:"मिळेल", kiti:"किती", kasa:"कसा", sathi:"साठी", tumhi:"तुम्ही"},
  gu: {mane:"મને", joie:"જોઈએ", joiye:"જોઈએ", chhe:"છે", che:"છે",
    kyare:"ક્યારે", kem:"કેમ", shu:"શું", nathi:"નથી", tame:"તમે", chhu:"છું",
    malse:"મળશે", ketla:"કેટલા", karvu:"કરવું", tamne:"તમને"},
  pa: {mainu:"ਮੈਨੂੰ", menu:"ਮੈਨੂੰ", chahida:"ਚਾਹੀਦਾ", chahidi:"ਚਾਹੀਦੀ",
    kithe:"ਕਿੱਥੇ", kiven:"ਕਿਵੇਂ", kadon:"ਕਦੋਂ", hai:"ਹੈ", nahi:"ਨਹੀਂ", sanu:"ਸਾਨੂੰ",
    tusi:"ਤੁਸੀਂ", dasso:"ਦੱਸੋ", tuhanu:"ਤੁਹਾਨੂੰ", vich:"ਵਿੱਚ", kinne:"ਕਿੰਨੇ"},
  or: {mate:"ମତେ", mote:"ମୋତେ", darkar:"ଦରକାର", kemiti:"କେମିତି", kebe:"କେବେ",
    kouthi:"କେଉଁଠି", achhi:"ଅଛି", mu:"ମୁଁ", sahajya:"ସାହାଯ୍ୟ", mora:"ମୋର",
    karibi:"କରିବି", kete:"କେତେ", miliba:"ମିଳିବ", kuhantu:"କୁହନ୍ତୁ", heba:"ହେବ"},
};

// Resolve only established variants. Keep vowel length and doubled consonants
// for unknown words, where collapsing them can change the meaning.
function colloquial(word: string, lang: Exclude<Lang,"en">) {
  const dict = forms[lang], aliases: Record<string,string> = variants[lang];
  for (const key of new Set([word, word.replace(/([a-z])\1{2,}/g,"$1$1"), word.replace(/([a-z])\1{2,}/g,"$1")])) {
    if (Object.hasOwn(dict,key)) return dict[key];
    if (Object.hasOwn(aliases,key)) return dict[aliases[key]];
  }
}

const english = new Set(("i my the to for a an and is in of on with your how can do it this that " +
  "thank thanks you ok yes no please new update submit submitted pending approved rejected " +
  "passport photo proof file download print receipt copy login password username website " +
  "birth ration driving test ticket bus train marga road street gate branch menu").split(" "));

// Keep URLs, email, IDs, numbers, whitespace and punctuation byte-for-byte.
const token = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w.-]+|[\w-]+(?:\.[\w-]+)+(?:\/\S*)?|[\w]+(?:[-'][\w]+)*/gi;

export function planTransliteration(text: string, lang: Lang | null) {
  if (!lang || lang === "en") return null;
  const slots = new Map<string,number>();
  const parts: (string | number)[] = [];
  let end = 0;
  for (const match of text.matchAll(token)) {
    const raw = match[0], word = raw.toLowerCase();
    if (!/^[a-z]{1,48}$/.test(word) || shared.has(word)) continue;
    if (word === "main" && /^\s+(road|street|gate|branch|menu)\b/i.test(text.slice(match.index+raw.length))) continue;
    const known = colloquial(word,lang);
    if (!known && (english.has(word) || /^[A-Z]{2,6}$/.test(raw))) continue;
    parts.push(text.slice(end, match.index));
    if (known) parts.push(known);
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
