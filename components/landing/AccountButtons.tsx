"use client";

import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { useLoggedIn } from "@/components/useLoggedIn";
import { useWords } from "@/components/words/WordsProvider";
import s from "./AccountButtons.module.css";

type Props = {
  guest?: boolean;
  /** When provided on the landing hero, clicking Log in / Sign up transitions inline instead of leaving the page. */
  onOpenAuth?: (mode: "login" | "signup") => void;
};

/** The hero has a quiet shortcut for testing the guest journey during development. */
export function AccountButtons({ guest = false, onOpenAuth }: Props) {
  const { t } = useWords();
  const loggedIn = useLoggedIn();

  if (loggedIn) {
    return (
      <div className={`row actions ${s.pair}`}>
        <Button kind="primary" icon="home" href="/ask" data-read>
          {t("button.home")}
        </Button>
      </div>
    );
  }
  return (
    <div>
      <div className={`row actions ${s.pair}`}>
        {onOpenAuth ? (
          <>
            <Button
              kind="primary"
              icon="person"
              onClick={() => onOpenAuth("login")}
              data-read
            >
              {t("button.log_in")}
            </Button>
            <Button
              kind="secondary"
              icon="personAdd"
              onClick={() => onOpenAuth("signup")}
              data-read
            >
              {t("button.sign_up")}
            </Button>
          </>
        ) : (
          <>
            <Button kind="primary" icon="person" href="/login" data-read>
              {t("button.log_in")}
            </Button>
            <Button kind="secondary" icon="personAdd" href="/signup" data-read>
              {t("button.sign_up")}
            </Button>
          </>
        )}
      </div>
      {guest && process.env.NODE_ENV === "development" && (
        <div className={s.guest}>
          <Button kind="quiet" icon="home" href={hasPage("/home") ? "/home" : "/ask"} data-read>
            {t("button.without_account")}
          </Button>
        </div>
      )}
    </div>
  );
}
