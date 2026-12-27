"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
    setError(null);
    if (onModeChange) {
      onModeChange(next);
    } else {
      setInternalMode(next);
    }
  };

  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingAccount, setPendingAccount] = useState<Account | null>(null);
  const [pendingIsNewUser, setPendingIsNewUser] = useState(false);

  const afterAuthRoute = "/ask";

  async function handleGoogleLogin() {
    setError(null);
    setBusy(true);
    const res = await logIn();
    setBusy(false);

    if (!res.ok) {
      setError("Login did not finish. Try again, or continue without an account.");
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
    setError(null);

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
      setError("Login did not finish. Try again, or continue without an account.");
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

  return (
    <section
      className={s.card}
      aria-label={mode === "login" ? "Log in to Marga" : "Create your account"}
    >
      <div className={s.top}>
        <span className={s.brandRow}>
          <Logo className={s.miniLogo} />
          <span className={s.eyebrow}>MARGA · ACCOUNT</span>
        </span>
        {onClose ? (
          <button
            type="button"
            className={s.closeBtn}
            onClick={onClose}
            aria-label="Back to welcome"
          >
            <Icon name="cross" />
          </button>
        ) : (
          <Link href="/" className={s.closeBtn} aria-label="Back to home">
            <Icon name="cross" />
          </Link>
        )}
      </div>

      <h2 className={s.heading} data-read>
        {mode === "login" ? (
          <>
            Log in to{" "}
            <span className={s.accentWord}>
              Marga
              <svg viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength={1} d="M3 10.5Q60 2.5 117 9" />
              </svg>
            </span>
          </>
        ) : (
          <>
            Create your{" "}
            <span className={s.accentWord}>
              account
              <svg viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength={1} d="M3 10.5Q60 2.5 117 9" />
              </svg>
            </span>
          </>
        )}
      </h2>
      {mode === "login" && (
        <p className={s.subtitle} data-read>
          Your papers and your plan stay on this device. We keep only your name,
          email and profile picture.
        </p>
      )}

      {/* Segmented pill toggle */}
      <div className={s.switcher} role="tablist" aria-label="Account mode" data-mode={mode}>
        <span className={s.thumb} aria-hidden="true" />
        <button
          type="button"
          role="tab"
          className={s.tab}
          aria-selected={mode === "login"}
          onClick={() => setMode("login")}
        >
          {t("button.log_in")}
        </button>
        <button
          type="button"
          role="tab"
          className={s.tab}
          aria-selected={mode === "signup"}
          onClick={() => setMode("signup")}
        >
          {t("button.sign_up")}
        </button>
      </div>

      {error && (
        <div className={s.errorBox} role="alert">
          <Icon name="alert" />
          <span>{error}</span>
        </div>
      )}

      {mode === "login" ? (
        <div key="login" className={s.panel} role="tabpanel">
          <GoogleButton
            label="Continue with Google"
            onClick={handleGoogleLogin}
            loading={busy}
          />
          <div className={s.divider}>or</div>
          <button
            type="button"
            className={s.guestBtn}
            onClick={handleContinueAsGuest}
            disabled={busy}
          >
            <Icon name="home" />
            <span>{t("button.without_account")}</span>
          </button>
        </div>
      ) : (
        <div key="signup" className={s.panel} role="tabpanel">
          {pendingAccount && (
            <div className={s.pendingNote}>
              {pendingIsNewUser
                ? `You’re new here (${pendingAccount.email ?? pendingAccount.name}). Tick the box below to finish creating your account.`
                : `Welcome back (${pendingAccount.email ?? pendingAccount.name}). Tick the box below to continue on this device.`}
            </div>
          )}

          <div className={s.langBlock}>
            <span className={s.langLabel}>{t("question.language")}</span>
            <div className={s.langGrid} role="group" aria-label={t("question.language")}>
              {languages.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  lang={item.code}
                  className={`${s.langPill} scripts`}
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
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>
              I agree that Marga keeps my name, email and profile picture, so I
              can log in and get reminders.
            </span>
          </label>

          <GoogleButton
            label={pendingAccount ? "Finish sign up" : "Sign up with Google"}
            onClick={handleGoogleSignUp}
            disabled={!agreed}
            loading={busy}
          />

          <button
            type="button"
            className={s.guestLink}
            onClick={handleContinueAsGuest}
            disabled={busy}
          >
            <Icon name="home" />
            <span>{t("button.without_account")}</span>
          </button>
        </div>
      )}

      <p className={s.safety}>
        <Icon name="shield" />
        <span>Marga never asks for your OTP or password.</span>
      </p>
    </section>
  );
}
