import type { ReactNode } from "react";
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
import "./styles.css";
import { LanguageProvider } from "../components/LanguageProvider";

export const metadata = { title: "Marga · Read aloud" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" dir="ltr">
      <body><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
