import type { Account } from "./types";

export const ACCOUNT_STORAGE_KEY = "marga.account";
export const GUEST_JOURNEY_KEY = "marga.journey.guest";
export const USER_JOURNEY_PREFIX = "marga.journey.";

export const GUEST_ACCOUNT: Account = {
  isGuest: true,
  uid: null,
  name: null,
  email: null,
  agreedOn: null,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidAccount(value: unknown): value is Account {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (typeof obj.isGuest !== "boolean") return false;
  if (obj.isGuest) {
    return (
      obj.uid === null &&
      obj.name === null &&
      obj.email === null &&
      obj.agreedOn === null
    );
  }
  return (
    typeof obj.uid === "string" &&
    obj.uid.length > 0 &&
    (typeof obj.name === "string" || obj.name === null) &&
    (typeof obj.email === "string" || obj.email === null) &&
    (typeof obj.agreedOn === "string" || obj.agreedOn === null)
  );
}

/**
 * Returns the active `Account` from browser storage, or `GUEST_ACCOUNT`.
 * Login must never block any page in Marga.
 */
export function getAccount(storage: StorageLike | null = defaultStorage()): Account {
  if (!storage) return { ...GUEST_ACCOUNT };
  try {
    const raw = storage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return { ...GUEST_ACCOUNT };
    const parsed = JSON.parse(raw);
    return isValidAccount(parsed) ? parsed : { ...GUEST_ACCOUNT };
  } catch {
    return { ...GUEST_ACCOUNT };
  }
}

function notifyAccountChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("marga:account-change"));
  }
}

/**
 * Persists an `Account` in `marga.account` on the user's device.
 */
export function saveAccount(
  account: Account,
  storage: StorageLike | null = defaultStorage()
): void {
  if (!storage) return;
  storage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
  if (typeof window !== "undefined" && storage === window.localStorage) {
    notifyAccountChange();
  }
}

/**
 * Resets the stored account back to `GUEST_ACCOUNT`.
 */
export function clearAccount(
  storage: StorageLike | null = defaultStorage()
): Account {
  if (storage) {
    storage.removeItem(ACCOUNT_STORAGE_KEY);
    if (typeof window !== "undefined" && storage === window.localStorage) {
      notifyAccountChange();
    }
  }
  return { ...GUEST_ACCOUNT };
}

/**
 * Returns the storage key for the current person's `Journey`:
 * `marga.journey.guest` for a guest, or `marga.journey.<uid>` for a signed-in user.
 */
export function journeyStorageKey(account: Account): string {
  if (account.isGuest || !account.uid) {
    return GUEST_JOURNEY_KEY;
  }
  return `${USER_JOURNEY_PREFIX}${account.uid}`;
}

/**
 * Moves a guest's saved plan to the user's own storage key when they log in,
 * unless that user already has a saved plan on this device.
 * Matches HLT-AG-27_pages.md section 8.
 */
export function migrateGuestJourneyToUser(
  uid: string,
  storage: StorageLike | null = defaultStorage()
): boolean {
  if (!storage || !uid) return false;
  const userKey = `${USER_JOURNEY_PREFIX}${uid}`;
  const existingUserJourney = storage.getItem(userKey);
  if (existingUserJourney !== null) {
    return false;
  }
  const guestJourney = storage.getItem(GUEST_JOURNEY_KEY);
  if (guestJourney === null) {
    return false;
  }
  storage.setItem(userKey, guestJourney);
  storage.removeItem(GUEST_JOURNEY_KEY);
  return true;
}

export * from "./types";
