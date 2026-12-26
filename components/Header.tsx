"use client";

import Link from "next/link";
import { Button } from "./Button";
import { LanguagePicker } from "./LanguagePicker";
import { Logo } from "./Logo";
import { ReadAloud } from "./ReadAloud";
import { TextSizePicker } from "./TextSizePicker";
import { ThemeButton } from "./ThemeButton";
import { useLoggedIn } from "./useLoggedIn";
import { useWords } from "./words/WordsProvider";
import s from "./Header.module.css";

/** The same header on every page. The controls always come in this order. The landing page has its own Log in and Sign up. */
export function Header({ landing = false }: { landing?: boolean }) {
  const { t } = useWords();
  const loggedIn = useLoggedIn();

  return (
    <header className={`shell ${s.header}`} data-landing={landing}>
      <Link href="/" className={s.brand}>
        <Logo className={s.logo} />
        <span>Marga</span>
      </Link>
      <div className={s.tools}>
        <ReadAloud />
        <TextSizePicker />
        <div>
          <ThemeButton />
        </div>
        <LanguagePicker />
      </div>
      {!landing && (
        <div className={s.account}>
          {loggedIn ? (
            <Button kind="outline" href="/home">
              {t("button.home")}
            </Button>
          ) : (
            <>
              <Button kind="quiet" href="/login">
                {t("button.log_in")}
              </Button>
              <Button kind="outline" href="/signup">
                {t("button.sign_up")}
              </Button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
