"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { useWords } from "./words/WordsProvider";

type Props = {
  children: ReactNode;
  /** The one H1 of a task page, with Back above it. Leave it out only on a page that draws its own H1. */
  title?: string;
  /** Where Back leads. */
  back?: string;
  /** True for a page that fills a large screen, such as many cards side by side. A page of text stays narrow. */
  wide?: boolean;
  /** The landing page has its own, larger Log in and Sign up, and a picture that reaches up to the header. */
  landing?: boolean;
};

/** Header, content and footer around every page. */
export function PageFrame({ children, title, back = "/", wide = false, landing = false }: Props) {
  const { t } = useWords();
  return (
    <div className="page">
      <a href="#main" className="btn skip">
        {t("label.skip")}
      </a>
      <Header landing={landing} />
      <main id="main" className="shell" style={{ flex: 1 }}>
        {title ? (
          <div className="task" data-wide={wide}>
            <Button kind="quiet" icon="back" href={back}>
              {t("button.back")}
            </Button>
            <h1 data-read style={{ marginBlock: "1rem 1.5rem" }}>
              {title}
            </h1>
            {children}
          </div>
        ) : (
          children
        )}
      </main>
      <Footer />
    </div>
  );
}
