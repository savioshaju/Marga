import {
  deleteUser,
  getAdditionalUserInfo,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { todayInIndia } from "../planner/dates";
import { createGoogleProvider, getFirebaseAuth } from "./firebase";
import {
  clearAccount,
  getAccount,
  GUEST_ACCOUNT,
  migrateGuestJourneyToUser,
  saveAccount,
} from "./index";
import type { Account } from "./types";

export const AGREED_USERS_STORAGE_KEY = "marga.agreedUsers";

export type LoginResult =
  | {
      ok: true;
      account: Account;
      needsAgreement: boolean;
      isNewUser: boolean;
    }
  | {
      ok: false;
      error: "login_failed";
    };

function readAgreedDate(uid: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AGREED_USERS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[uid] === "string" ? map[uid] : null;
  } catch {
    return null;
  }
}

function writeAgreedDate(uid: string, agreedOn: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(AGREED_USERS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[uid] = agreedOn;
    window.localStorage.setItem(AGREED_USERS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Opens Google's own sign-in pop-up (`signInWithPopup`, never redirect).
 * Matches HLT-AG-27_pages.md sections 4, 5, 7, and 8.
 * Never saves `agreedOn` until the user ticks the agreement box on `/signup`.
 */
export async function logIn(): Promise<LoginResult> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, error: "login_failed" };
  }

  try {
    const credential = await signInWithPopup(auth, createGoogleProvider());
    const user = credential.user;
    const isNewUser = Boolean(getAdditionalUserInfo(credential)?.isNewUser);
    const existing = getAccount();
    const rememberedAgreedOn =
      (existing.uid === user.uid ? existing.agreedOn : null) ??
      readAgreedDate(user.uid);

    if (!isNewUser && rememberedAgreedOn) {
      const account: Account = {
        isGuest: false,
        uid: user.uid,
        name: user.displayName ?? null,
        email: user.email ?? null,
        agreedOn: rememberedAgreedOn,
      };
      saveAccount(account);
      migrateGuestJourneyToUser(user.uid);
      return {
        ok: true,
        account,
        needsAgreement: false,
        isNewUser: false,
      };
    }

    const pendingAccount: Account = {
      isGuest: false,
      uid: user.uid,
      name: user.displayName ?? null,
      email: user.email ?? null,
      agreedOn: null,
    };
    return {
      ok: true,
      account: pendingAccount,
      needsAgreement: true,
      isNewUser,
    };
  } catch {
    return { ok: false, error: "login_failed" };
  }
}

/**
 * Saves `agreedOn` after the user ticks the box on `/signup`,
 * persists `marga.account`, and migrates any guest plan to their `uid`.
 */
export function completeSignUpAgreement(
  pendingAccount: Account,
  today: string = todayInIndia()
): Account {
  if (pendingAccount.isGuest || !pendingAccount.uid) {
    return { ...GUEST_ACCOUNT };
  }
  const agreedAccount: Account = {
    ...pendingAccount,
    isGuest: false,
    agreedOn: today,
  };
  writeAgreedDate(pendingAccount.uid, today);
  saveAccount(agreedAccount);
  migrateGuestJourneyToUser(pendingAccount.uid);
  return agreedAccount;
}

/**
 * Called if someone arrived at `/signup` already signed in with Google
 * and clicks "Continue without an account" without agreeing.
 * Signs out, deletes the Firebase account if it was newly created, and resets to guest.
 */
export async function cancelPendingSignUp(isNewUser: boolean): Promise<Account> {
  const auth = getFirebaseAuth();
  if (auth) {
    try {
      const current = auth.currentUser;
      if (isNewUser && current) {
        await deleteUser(current);
      } else {
        await signOut(auth);
      }
    } catch {
      try {
        await signOut(auth);
      } catch {
        // Ignore sign-out errors while falling back to guest
      }
    }
  }
  return clearAccount();
}

/**
 * Logs the user out from Firebase and resets `marga.account` to guest.
 */
export async function logOut(): Promise<Account> {
  const auth = getFirebaseAuth();
  if (auth) {
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out failure and clear local session
    }
  }
  return clearAccount();
}
