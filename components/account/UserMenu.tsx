"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import { logOut } from "@/lib/account/auth";
import { getAccount } from "@/lib/account";
import type { Account } from "@/lib/account/types";
import s from "./UserMenu.module.css";

/**
 * The profile button at the top right. It shows the person's initial when they are logged in, and opens their
 * lists, their reminders and Sign out. For a guest it opens Log in and Sign up.
 */
export function UserMenu({ hideForGuest = false }: { hideForGuest?: boolean }) {
  const { t } = useWords();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      const current = getAccount();
      setAccount(current.isGuest ? null : current);
    };
    sync();
    window.addEventListener("marga:account-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("marga:account-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!account && hideForGuest) return null;

  const displayName = account ? account.name?.trim() || account.email?.split("@")[0] || "Account" : "";
  const label = account ? displayName : t("button.log_in");
  const close = () => setOpen(false);

  async function handleSignOut() {
    setOpen(false);
    await logOut();
    router.push("/");
  }

  return (
    <div ref={wrapRef} className={s.wrap} data-user-menu>
      <button
        type="button"
        className={s.trigger}
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={s.avatar} aria-hidden="true">
          {account ? displayName.charAt(0).toUpperCase() : <Icon name="person" />}
        </span>
      </button>

      {open && (
        <div className={s.menu} role="menu" aria-label={label}>
          {account ? (
            <div className={s.identity}>
              <span className={s.fullName}>{displayName}</span>
              {account.email && <span className={s.email}>{account.email}</span>}
            </div>
          ) : (
            <>
              <Link href="/login" className={s.menuItem} role="menuitem" onClick={close}>
                <Icon name="person" />
                <span>{t("button.log_in")}</span>
              </Link>
              <Link href="/signup" className={s.menuItem} role="menuitem" onClick={close}>
                <Icon name="personAdd" />
                <span>{t("button.sign_up")}</span>
              </Link>
            </>
          )}
          <div className={s.rule} />
          <Link href="/todo" className={s.menuItem} role="menuitem" onClick={close}>
            <Icon name="todo" />
            <span>{t("todo.nav")}</span>
          </Link>
          <Link href="/reminders" className={s.menuItem} role="menuitem" onClick={close}>
            <Icon name="bell" />
            <span>{t("button.remind_me")}</span>
          </Link>
          {account && (
            <button type="button" className={`${s.menuItem} ${s.signOut}`} role="menuitem" onClick={handleSignOut}>
              <Icon name="back" />
              <span>{t("button.log_out")}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
