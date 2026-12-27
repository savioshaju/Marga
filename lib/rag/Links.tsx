import {SourceCards as Official} from "@/components/plan/SourceCards";
import {useWords} from "@/components/words/WordsProvider";
import {getText} from "@/language-demo/lib/language";

export function SourceCards(props:React.ComponentProps<typeof Official>) {
  const {lang}=useWords();
  return <>
    <Official {...props}/>
    <nav style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}>
      <a href={"/test/sources?lang="+lang}>{getText("page.ask_title",lang)} · 11</a>
      <a href={"/form-help?lang="+lang}>{getText("button.form_help",lang)}</a>
      <a href={"/test/language?lang="+lang}>{getText("button.read_aloud",lang)}</a>
    </nav>
  </>;
}
