"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserMenu } from "./account/UserMenu";
import { Button } from "./Button";
import { LanguagePicker } from "./LanguagePicker";
import { Logo } from "./Logo";
import { ReadAloud } from "./ReadAloud";
import { TextSizePicker } from "./TextSizePicker";
import { ThemeButton } from "./ThemeButton";
import { useLoggedIn } from "./useLoggedIn";
import { useWords } from "./words/WordsProvider";
import s from "./Header.module.css";

/** The landing page already has its own Log in and Sign up under the headline. */
export function Header({ landing = false }: { landing?: boolean }) {
  const { t } = useWords();
  const loggedIn = useLoggedIn();
  const pathname = usePathname();

  return (
    <header className={`shell ${s.header}`} data-landing={landing}>
      <Link href="/" className={s.brand}>
        <Logo className={s.logo} />
        <span>Marga</span>
      </Link>
      <div className={s.tools}>
        {pathname !== "/ask" && <ReadAloud />}
        <TextSizePicker />
        <div>
          <ThemeButton />
        </div>
        <div data-lang-picker>
          <LanguagePicker />
        </div>
        <UserMenu />
      </div>
      {!landing && !loggedIn && (
        <div className={s.account}>
          <Button kind="quiet" href="/login">
            {t("button.log_in")}
          </Button>
          <Button kind="outline" href="/signup">
            {t("button.sign_up")}
          </Button>
        </div>
      )}
    </header>
  );
}
