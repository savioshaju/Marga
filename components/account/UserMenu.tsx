"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logOut } from "@/lib/account/auth";
import { getAccount } from "@/lib/account";
import type { Account } from "@/lib/account/types";
import s from "./UserMenu.module.css";

/**
 * Logged-in profile pill rendered right inside Header's white pill toolbar.
 * Shows initial avatar + name + chevron, opening a dropdown with name, email,
 * Home shortcut, and Sign out.
 */
export function UserMenu() {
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

  if (!account) return null;

  const displayName = account.name?.trim() || account.email?.split("@")[0] || "Account";
  const initial = displayName.charAt(0).toUpperCase();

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
        aria-label={`Account menu for ${displayName}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={s.avatar} aria-hidden="true">
          {initial}
        </span>
      </button>

      {open && (
        <div className={s.menu} role="menu" aria-label="Account menu">
          <div className={s.identity}>
            <span className={s.fullName}>{displayName}</span>
            {account.email && <span className={s.email}>{account.email}</span>}
          </div>
          <div className={s.rule} />
          <button
            type="button"
            className={`${s.menuItem} ${s.signOut}`}
            role="menuitem"
            onClick={handleSignOut}
          >
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}
