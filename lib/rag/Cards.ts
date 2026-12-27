import {isLang} from "@/components/words/languages";
import {getSource as lookup,type SourceCard} from "@/language-demo/lib/sources";
export {checkAnswer} from "@/language-demo/lib/sources";

// The district and directory evidence only lives in this browser tab.
const extra=new Map<string,SourceCard>();
export function remember(cards:SourceCard[]) {
  for(const card of cards) {
    if(!card.url || !/^(web-|directory-|national-)/.test(card.source)) continue;
    const url=new URL(card.url);
    if(url.protocol!=="https:" || !/\.(gov|nic)\.in$/i.test(url.hostname)) continue;
    extra.set(card.source,card);
    if(extra.size>64) extra.delete(extra.keys().next().value!);
  }
}
export async function getSource(...args:Parameters<typeof lookup>) {
  const card=await lookup(...args) ?? extra.get(args[0]) ?? null;
  if(!card) return null;
  const t=card.translation;
  return {...card,translation:t && isLang(t.to)?{...t,to:t.to}:null};
}
