"use client";

import Link from "next/link";
import { UserMenu } from "./account/UserMenu";
import { LanguagePicker } from "./LanguagePicker";
import { Logo } from "./Logo";
import { ReadAloud } from "./ReadAloud";
import { TextSizePicker } from "./TextSizePicker";
import { TodoLink } from "./todo/TodoLink";
import { ThemeButton } from "./ThemeButton";
import s from "./Header.module.css";

/** The landing page already has its own Log in and Sign up under the headline. */
export function Header({ landing = false }: { landing?: boolean }) {
  return (
    <header className={`shell ${s.header}`} data-landing={landing}>
      <Link href="/" className={s.brand}>
        <Logo className={s.logo} />
        <span>Marga</span>
      </Link>
      {!landing && <TodoLink />}
      <div className={s.tools}>
        <ReadAloud />
        <TextSizePicker />
        <div>
          <ThemeButton />
        </div>
        <div data-lang-picker>
          <LanguagePicker />
        </div>
      </div>
      <div className={s.account}>
        <UserMenu hideForGuest={landing} />
      </div>
    </header>
  );
}
