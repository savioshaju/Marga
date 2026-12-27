// Use variant keys as evidence, never as an unconditional rewrite. For example,
// doubled consonants in Malayalam and short vs long vowels can change meaning.
const patterns = {
  ml: /aa|ee|oo|([kptlnmy])\1/g,
  hi: /aa|ee|oo|sh|chh/g,
  ta: /aa|ee|oo|([kptnl])\1/g,
  te: /aa|ee|oo|([kptnl])\1/g,
  kn: /aa|ee|oo|([kptnl])\1/g,
  bn: /aa|ee|oo|sh|bh/g,
  mr: /aa|ee|oo|sh|chh/g,
  gu: /aa|ee|oo|chh|sh/g,
  pa: /aa|ee|oo|([kptnl])\1/g,
  or: /aa|ee|oo|sh|chh/g,
};

function phonetic(word,lang) {
  return word.replace(patterns[lang],part=>{
    if (part === "ee") return "i";
    if (part === "oo") return "u";
    if (part === "chh") return "ch";
    if (part === "bh") return "v";
    return part[0];
  });
}

export function makeDictionary(lang,{terms,counts,pairs}) {
  const usage = new Map(terms.map((word,i)=>[word,counts[i]]));
  const aliases = new Map();
  for (const [word,ids] of Object.entries(pairs)) {
    if (word.length < 4) continue;
    const key = phonetic(word,lang);
    const matches = aliases.get(key) ?? new Set();
    for (const id of ids) matches.add(terms[id]);
    aliases.set(key,matches);
  }
  return {lang,terms,pairs,aliases,usage};
}

// Neural scores are average log probability per output symbol. Keep the
// frequency bonus bounded so a familiar word can't replace a strong name.
export function rankSpellings(dict,word,choices,variants=true) {
  if (!dict) return choices;
  const {pairs,terms,lang,aliases,usage} = dict;
  const exact = Object.hasOwn(pairs,word) ? pairs[word].map(id=>terms[id]) : [];
  const near = variants && word.length>=4 ? aliases.get(phonetic(word,lang)) : undefined;
  const ranked = choices.map(({text,score})=>{
    const count = usage.get(text) ?? 0;
    // Calibrated on 160 validation words per language, independently of test data.
    const prior = count ? 0.8 + Math.min(0.45, Math.log1p(count)*0.099) : 0;
    const match = exact.includes(text) ? 0.1 : near?.has(text) ? 0.05 : 0;
    return {text, score:score+prior+match};
  });
  return ranked.sort((a,b)=>b.score-a.score);
}
