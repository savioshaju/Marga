import {findRefusal as team} from "@/lib/agent/parts/refusals";
import {findRefusal as local} from "@/language-demo/lib/refusals";

export function findRefusal(...args:Parameters<typeof team>) {
  const [masked,inDocument]=args;
  const result=team(...args);
  if(result || inDocument) return result;
  if(/\bcan (my \w+|someone( else)?|a friend|an agent|another person)\b/i.test(masked.text)) return null;
  return local(masked);
}
