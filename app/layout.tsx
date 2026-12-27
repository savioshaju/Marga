import type { Metadata, Viewport } from "next";
import {
  DM_Sans,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gujarati,
  Noto_Sans_Gurmukhi,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
} from "next/font/google";
import { ViewTransition, type ReactNode } from "react";
import { beforePaint } from "@/components/beforePaint";
import { InlineScript } from "@/components/InlineScript";
import { fetchLanguage, textFrom } from "@/components/words/files";
import { pickLanguage } from "@/components/words/pickLanguage";
import { WordsProvider } from "@/components/words/WordsProvider";
import "./marga.css";

// DM Sans for Latin, Noto Sans for each Indian script. A script font downloads only when its letters are on screen.
const latin = DM_Sans({ subsets: ["latin"], axes: ["opsz"], variable: "--font-latin" });
const devanagari = Noto_Sans_Devanagari({ preload: false, adjustFontFallback: false, variable: "--font-devanagari" });
const bengali = Noto_Sans_Bengali({ preload: false, adjustFontFallback: false, variable: "--font-bengali" });
const gurmukhi = Noto_Sans_Gurmukhi({ preload: false, adjustFontFallback: false, variable: "--font-gurmukhi" });
const gujarati = Noto_Sans_Gujarati({ preload: false, adjustFontFallback: false, variable: "--font-gujarati" });
const tamil = Noto_Sans_Tamil({ preload: false, adjustFontFallback: false, variable: "--font-tamil" });
const telugu = Noto_Sans_Telugu({ preload: false, adjustFontFallback: false, variable: "--font-telugu" });
const kannada = Noto_Sans_Kannada({ preload: false, adjustFontFallback: false, variable: "--font-kannada" });
const malayalam = Noto_Sans_Malayalam({ preload: false, adjustFontFallback: false, variable: "--font-malayalam" });

const fonts = [latin, devanagari, bengali, gurmukhi, gujarati, tamil, telugu, kannada, malayalam]
  .map((font) => font.variable)
  .join(" ");

export async function generateMetadata(): Promise<Metadata> {
  const file = await fetchLanguage(await pickLanguage());
  return {
    title: { default: `Marga: ${textFrom(file, "page.landing_title")}`, template: "%s | Marga" },
    description: textFrom(file, "page.landing_text"),
    applicationName: "Marga",
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff9ef" },
    { media: "(prefers-color-scheme: dark)", color: "#101321" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const first = await fetchLanguage(await pickLanguage());
  return (
    // The script changes attributes on <html> before React starts, so React is told to accept them.
    <html lang={first.lang} dir="ltr" data-theme="light" className={fonts} suppressHydrationWarning>
      <head>
        <InlineScript code={beforePaint} />
      </head>
      <body className="marga">
        <WordsProvider first={first}>
          {/* One page fades into the next. The styles are beside "page-swap" in marga.css. */}
          <ViewTransition default="page-swap">{children}</ViewTransition>
        </WordsProvider>
      </body>
    </html>
  );
}
