import { isLang, type Lang } from "@/components/words/languages";
import { todayInIndia } from "@/lib/planner/dates";
import type { Journey } from "./types";

/** People who share a phone must not see each other's plans, so each account has its own key. */
function storageKey(): string {
  const account = JSON.parse(localStorage.getItem("marga.account") ?? "null");
  return `marga.journey.${account?.uid ?? "guest"}`;
}

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** An empty journey. A new one keeps only the place and the language of the old one. */
export function newJourney(lang: Lang, old: Journey | null = null): Journey {
  return {
    id: `journey-${randomId()}`,
    service: null,
    place: old?.place ?? "IN",
    lang,
    facts: {
      holderName: null,
      birthDate: null,
      licenceExpiry: null,
      vehicleClass: null,
      challanHistory: null,
      noticeId: null,
      collegeDate: null,
      lastDate: null,
      certificateFrom: null,
      submitOn: null,
    },
    papers: [],
    notice: null,
    plan: null,
    whatIf: [],
    questionsAsked: 0,
    stopCode: null,
    updatedOn: todayInIndia(),
  };
}

/** The journey of the person using Marga now, or null when there is none or the saved copy is broken. */
export function loadJourney(): Journey | null {
  try {
    const journey = JSON.parse(localStorage.getItem(storageKey()) ?? "null");
    return journey && isLang(journey.lang) ? journey : null;
  } catch {
    return null;
  }
}

export function saveJourney(journey: Journey): void {
  try {
    localStorage.setItem(storageKey(), JSON.stringify({ ...journey, updatedOn: todayInIndia() }));
  } catch {
    // Storage is full or blocked. Marga still works, it just forgets when the page closes.
  }
}

/** A random id for the daily AI limit. It says nothing about the person. */
export function visitorId(): string {
  try {
    const saved = localStorage.getItem("marga.visitorId");
    if (saved) return saved;
    const made = `visitor-${randomId()}`;
    localStorage.setItem("marga.visitorId", made);
    return made;
  } catch {
    return "visitor-none";
  }
}
