"use client";

import { useEffect, useState } from "react";

/** Someone who has logged in sees Home instead of Log in. Swap this for getAccount() when lib/account is in. */
export function useLoggedIn(): boolean {
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    try {
      const account = JSON.parse(localStorage.getItem("marga.account") ?? "null");
      setLoggedIn(Boolean(account && !account.isGuest));
    } catch {
      setLoggedIn(false);
    }
  }, []);
  return loggedIn;
}
