"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { languages } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import {
  cancelPendingSignUp,
  completeSignUpAgreement,
  logIn,
} from "@/lib/account/auth";
import type { Account } from "@/lib/account/types";
import { GoogleButton } from "./GoogleButton";
import s from "./Auth.module.css";

export type AuthMode = "login" | "signup";

type Props = {
  initialMode?: AuthMode;
  /** Provided when rendered inline inside the landing hero so × slides back to the headline. */
  onClose?: () => void;
  /** Optional controlled mode switch when rendered inline. */
  mode?: AuthMode;
  onModeChange?: (mode: AuthMode) => void;
};

/** Glides to the height of what is inside, so the card never jumps when log in and sign up change places. */
function Glide({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Held here: the card can be taken off the page before the watching stops.
    const box = outer.current!;
    const content = inner.current!;
    const watch = new ResizeObserver(() => {
      box.style.height = `${content.offsetHeight}px`;
    });
    watch.observe(content);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={outer} className={s.glide}>
      <div ref={inner}>{children}</div>
    </div>
  );
}

export function AuthCard({
  initialMode = "login",
  onClose,
  mode: controlledMode,
  onModeChange,
}: Props) {
  const router = useRouter();
  const { lang, t, setLang } = useWords();

  const [internalMode, setInternalMode] = useState<AuthMode>(initialMode);
  const mode = controlledMode ?? internalMode;
  const setMode = (next: AuthMode) => {
    setFailed(false);
    if (onModeChange) {
      onModeChange(next);
    } else {
      setInternalMode(next);
    }
  };

  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pendingAccount, setPendingAccount] = useState<Account | null>(null);
  const [pendingIsNewUser, setPendingIsNewUser] = useState(false);

  // Inside the landing page the card takes the headline's place, so the keyboard goes to it.
  const inline = onClose !== undefined;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!inline) return;
    // A moment later: at the very start of its entrance the card does not count as visible yet.
    const soon = setTimeout(() => title.current?.focus({ preventScroll: true }), 80);
    return () => clearTimeout(soon);
  }, [inline]);

  const afterAuthRoute = "/ask";

  async function handleGoogleLogin() {
    setFailed(false);
    setBusy(true);
    const res = await logIn();
    setBusy(false);

    if (!res.ok) {
      setFailed(true);
      return;
    }
    if (res.needsAgreement) {
      setPendingAccount(res.account);
      setPendingIsNewUser(res.isNewUser);
      setAgreed(false);
      setMode("signup");
      return;
    }
    router.push(afterAuthRoute);
  }

  async function handleGoogleSignUp() {
    if (!agreed) return;
    setFailed(false);

    // Arrived from Login already signed in with Google -> save agreement without reopening popup
    if (pendingAccount && !pendingAccount.isGuest && pendingAccount.uid) {
      completeSignUpAgreement(pendingAccount);
      router.push(afterAuthRoute);
      return;
    }

    setBusy(true);
    const res = await logIn();
    setBusy(false);

    if (!res.ok) {
      setFailed(true);
      return;
    }
    completeSignUpAgreement(res.account);
    router.push(afterAuthRoute);
  }

  async function handleContinueAsGuest() {
    if (pendingAccount) {
      setBusy(true);
      await cancelPendingSignUp(pendingIsNewUser);
      setPendingAccount(null);
      setPendingIsNewUser(false);
      setBusy(false);
    }
    router.push(afterAuthRoute);
  }

  // The landing page has its own h1, so there the card's title is one step down.
  const Title = inline ? "h2" : "h1";
  const isLogin = mode === "login";

  return (
    <section
      className={s.card}
      data-inline={inline}
      aria-labelledby="auth-title"
      onKeyDown={(event) => event.key === "Escape" && onClose?.()}
    >
      {onClose && (
        <button type="button" className={s.close} onClick={onClose} aria-label={t("button.back")}>
          <Icon name="cross" />
        </button>
      )}

      <div key={mode} className={s.head}>
        <Logo className={s.sun} />
        <Title id="auth-title" ref={title} tabIndex={-1} data-read>
          {t(isLogin ? "page.login_title" : "page.signup_title")}
        </Title>
        <svg className={s.stroke} viewBox="0 0 120 14" aria-hidden="true" focusable="false">
          <path pathLength={1} d="M4 10Q60 1 116 8" />
        </svg>
        {isLogin && <p data-read>{t("page.login_text")}</p>}
      </div>

      <div className={s.switcher} role="tablist" aria-label={t("button.log_in")} data-mode={mode}>
        <span className={s.thumb} aria-hidden="true" />
        <button type="button" role="tab" className={s.tab} aria-selected={isLogin} onClick={() => setMode("login")}>
          <Icon name="person" />
          <span>{t("button.log_in")}</span>
        </button>
        <button type="button" role="tab" className={s.tab} aria-selected={!isLogin} onClick={() => setMode("signup")}>
          <Icon name="personAdd" />
          <span>{t("button.sign_up")}</span>
        </button>
      </div>

      {failed && (
        <div className={s.error} role="alert">
          <Icon name="alert" />
          <span>{t("error.login_failed")}</span>
        </div>
      )}

      <Glide>
        {isLogin ? (
          <div key="login" className={s.panel} data-mode="login" role="tabpanel">
            <GoogleButton label={t("button.google_log_in")} onClick={handleGoogleLogin} loading={busy} />
            <div className={s.or}>{t("label.or")}</div>
            <Button kind="secondary" icon="home" onClick={handleContinueAsGuest} disabled={busy}>
              {t("button.without_account")}
            </Button>
          </div>
        ) : (
          <div key="signup" className={s.panel} data-mode="signup" role="tabpanel">
            {pendingAccount && (
              <p className={s.pending}>
                {t(pendingIsNewUser ? "label.new_here" : "label.welcome_back", {
                  who: pendingAccount.email ?? pendingAccount.name ?? "",
                })}
              </p>
            )}

            <div className={s.languages}>
              <p data-read>
                <Icon name="globe" />
                <span>{t("question.language")}</span>
              </p>
              <div role="group" aria-label={t("question.language")}>
                {languages.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    lang={item.code}
                    className="scripts"
                    aria-pressed={lang === item.code}
                    onClick={() => {
                      setLang(item.code).catch(() => {});
                    }}
                  >
                    {item.ownName}
                  </button>
                ))}
              </div>
            </div>

            <label className={s.agree} data-checked={agreed}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span data-read>{t("page.signup_agree")}</span>
            </label>

            <div>
              <GoogleButton
                label={t(pendingAccount ? "button.finish_sign_up" : "button.google_sign_up")}
                onClick={handleGoogleSignUp}
                disabled={!agreed}
                loading={busy}
              />
              {/* Says why the button does not work yet. It folds away once the box is ticked. */}
              <p className={s.first} data-done={agreed}>
                <span>{t("label.tick_first")}</span>
              </p>
            </div>

            <Button kind="quiet" icon="home" onClick={handleContinueAsGuest} disabled={busy}>
              {t("button.without_account")}
            </Button>
          </div>
        )}
      </Glide>

      <p className={s.safety}>
        <Icon name="shield" />
        <span>{t("page.never_ask")}</span>
      </p>
    </section>
  );
}
