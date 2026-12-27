"use client";

import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { useLoggedIn } from "@/components/useLoggedIn";
import { useWords } from "@/components/words/WordsProvider";
import s from "./AccountButtons.module.css";

type Props = {
  /** Adds the small way in for someone without an account. */
  guest?: boolean;
};

/** The way in. Someone who is already logged in gets one button to their homepage. */
export function AccountButtons({ guest = false }: Props) {
  const { t } = useWords();
  const loggedIn = useLoggedIn();

  if (loggedIn) {
    return (
      <div className={`row actions ${s.pair}`}>
        <Button kind="primary" icon="home" href="/home" data-read>
          {t("button.home")}
        </Button>
      </div>
    );
  }
  return (
    <div>
      <div className={`row actions ${s.pair}`}>
        <Button kind="primary" icon="person" href="/login" data-read>
          {t("button.log_in")}
        </Button>
        <Button kind="secondary" icon="personAdd" href="/signup" data-read>
          {t("button.sign_up")}
        </Button>
      </div>
      {guest && (
        <div className={s.guest}>
          <Button kind="quiet" icon="home" href={hasPage("/home") ? "/home" : "/ask"} data-read>
            {t("button.without_account")}
          </Button>
        </div>
      )}
    </div>
  );
}
