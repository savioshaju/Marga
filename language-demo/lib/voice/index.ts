export { createMithiReader, mithiVoices, type Playback } from "./mithi";
import {createMithiReader,mithiVoices} from "./mithi";
import {locales,type Lang} from "../language";

type Recognition={
  lang:string;interimResults:boolean;
  start():void; stop():void; abort():void;
  onresult:(event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void;
  onerror:(event:{error:string})=>void;
  onend:()=>void;
};
export type Listening={words:Promise<string>;stop:()=>void;cancel:()=>void};
export function listen(lang:Lang,onWords?:(words:string)=>void):Listening {
  const api=globalThis as unknown as Record<string,(new()=>Recognition)|undefined>;
  const Browser=api.SpeechRecognition??api.webkitSpeechRecognition;
  if(!Browser) return {words:Promise.reject(Error("voice_not_supported")),stop(){},cancel(){}};
  const mic=new Browser();
  mic.lang=lang==="pa"?"pa-Guru-IN":locales[lang];
  mic.interimResults=true;
  let heard="",finished=false;
  let finish:()=>void;
  const words=new Promise<string>((resolve,reject)=>{
    finish=()=>{finished=true;resolve(heard)};
    mic.onresult=e=>{
      if(finished) return;
      heard=Array.from(e.results,r=>r[0].transcript).join(" ").trim();
      onWords?.(heard);
    };
    mic.onerror=e=>{
      if(finished) return;
      if(e.error==="no-speech"||e.error==="aborted") return finish();
      finished=true;
      reject(Error(e.error));
    };
    mic.onend=finish;
    mic.start();
  });
  return {words,stop(){if(!finished) mic.stop()},cancel(){
    if(finished) return;
    heard="";
    finish();
    mic.abort();
  }};
}

let player:ReturnType<typeof createMithiReader>|undefined;
export function speak(text:string,_textKey:string|null,lang:Lang) {
  // Mithi compares the exact localized text before replaying a saved clip.
  player??=createMithiReader(()=>{});
  player.speak(text,mithiVoices(lang)[0],1);
}
