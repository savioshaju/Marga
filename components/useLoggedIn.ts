"use client";

import { useEffect, useState } from "react";

/** Someone who has logged in sees their profile menu instead of Log in / Sign up. */
export function useLoggedIn(): boolean {
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    const sync = () => {
      try {
        const account = JSON.parse(localStorage.getItem("marga.account") ?? "null");
        setLoggedIn(Boolean(account && !account.isGuest));
      } catch {
        setLoggedIn(false);
      }
    };
    sync();
    window.addEventListener("marga:account-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("marga:account-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return loggedIn;
}
