import "@fontsource-variable/dm-sans";
import "@fontsource-variable/noto-sans-malayalam";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-tamil";
import "@fontsource-variable/noto-sans-telugu";
import "@fontsource-variable/noto-sans-kannada";
import "@fontsource-variable/noto-sans-bengali";
import "@fontsource-variable/noto-sans-gujarati";
import "@fontsource-variable/noto-sans-gurmukhi";
import "@fontsource-variable/noto-sans-oriya";
import type {ReactNode} from "react";
import {LanguageProvider} from "@/language-demo/components/LanguageProvider";
import "./tools.css";

export default function Tools({children}:{children:ReactNode}) {
  return <div className="kishan-tools"><LanguageProvider>
    <a href="/ask" style={{padding:"1rem",display:"inline-block"}}>← Marga</a>
    {children}
  </LanguageProvider></div>;
}
