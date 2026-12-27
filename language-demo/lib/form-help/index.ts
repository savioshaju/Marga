import licence from "./form_2.json";
import tamil from "./income_ta.json";
import {getText,type Lang,type TextKey} from "../language";
import {getSource} from "../sources";

export type FormHelp={form:string;formLang:string;fields:{name:string;label:string;source:string}[]};
export const forms:FormHelp[]=[licence,tamil];

export async function fieldHelp(form:string,name:string,lang:Lang) {
  const field=forms.find(f=>f.form===form)?.fields.find(f=>f.name===name);
  if(!field) return null;
  const card=await getSource(field.source,{notice:null},lang);
  if(!card || !card.officialLine.includes(field.label)) return null;
  return {field,card,text:getText(("form_help."+form+"."+name) as TextKey,lang)};
}
