import { ruleRef } from "./index";
import type { RuleRecord, RuleRef, RuleState } from "./types";

export type RuleCheckResult = "same" | "different" | "missing" | "page_closed";
export type WatcherMode = "mark" | "report_only";

export interface RuleCheckRow {
  rule: RuleRef;
  checked_on: string;
  result: RuleCheckResult;
  new_line: string | null;
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, "\n")
    .replace(/<\/?(p|div|li|tr|br|h[1-6]|section|article)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u0d7f\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);
}

function daysBetween(olderIso: string, newerIso: string): number {
  const older = Date.parse(`${olderIso}T00:00:00Z`);
  const newer = Date.parse(`${newerIso}T00:00:00Z`);
  return Math.floor((newer - older) / 86_400_000);
}

/**
 * Compares a rule's saved `officialLine` against fetched page text (or HTML).
 * Returns `same`, `different` (with the candidate `newLine`), `missing`, or `page_closed`.
 */
export function compareOfficialLine(
  savedLine: string,
  pageContent: string | null
): { result: RuleCheckResult; newLine: string | null } {
  if (pageContent === null) {
    return { result: "page_closed", newLine: null };
  }

  const plainText = stripHtml(pageContent);
  const normSaved = normalizeWhitespace(savedLine);
  const normPage = normalizeWhitespace(plainText);

  if (!normSaved) {
    return { result: "missing", newLine: null };
  }

  if (normPage.includes(normSaved)) {
    return { result: "same", newLine: null };
  }

  // Look for a modified version of the same line (high word overlap)
  const savedTokens = new Set(tokenize(normSaved));
  if (savedTokens.size === 0) {
    return { result: "missing", newLine: null };
  }

  const candidates = plainText
    .split(/\n+|(?<=[.!?])\s+/)
    .map(normalizeWhitespace)
    .filter((line) => line.length >= 10);

  let bestLine: string | null = null;
  let bestScore = 0;

  for (const line of candidates) {
    const lineTokens = tokenize(line);
    if (lineTokens.length === 0) continue;
    let shared = 0;
    const seen = new Set<string>();
    for (const tok of lineTokens) {
      if (savedTokens.has(tok) && !seen.has(tok)) {
        seen.add(tok);
        shared += 1;
      }
    }
    const score = shared / savedTokens.size;
    if (score >= 0.5 && score > bestScore) {
      bestScore = score;
      bestLine = line;
    }
  }

  if (bestLine !== null) {
    return { result: "different", newLine: bestLine };
  }

  return { result: "missing", newLine: null };
}

/**
 * Fetches `rule.url` and produces a `rule_checks` row for `today`.
 * Skips relative URLs (e.g. `/sample-authority`) unless `baseUrl` is provided.
 */
export async function checkRuleUrl(
  rule: RuleRecord,
  today: string,
  options?: {
    fetchImpl?: typeof fetch;
    baseUrl?: string;
  }
): Promise<RuleCheckRow | null> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  let targetUrl = rule.url;

  if (!/^https?:\/\//i.test(targetUrl)) {
    if (!options?.baseUrl) {
      return null;
    }
    targetUrl = `${options.baseUrl.replace(/\/+$/, "")}${
      targetUrl.startsWith("/") ? "" : "/"
    }${targetUrl}`;
  }

  let content: string | null = null;
  try {
    const res = await fetchImpl(targetUrl, {
      method: "GET",
      headers: { Accept: "text/html,text/plain;q=0.9" },
    });
    if (res.ok) {
      content = await res.text();
    }
  } catch {
    content = null;
  }

  const compared = compareOfficialLine(rule.officialLine, content);

  return {
    rule: ruleRef(rule),
    checked_on: today,
    result: compared.result,
    new_line: compared.newLine,
  };
}

/**
 * Resolves `WATCHER_MODE` from env (`mark` or `report_only`).
 */
export function getWatcherMode(): WatcherMode {
  const raw =
    typeof process !== "undefined" ? process.env?.WATCHER_MODE : undefined;
  return raw === "report_only" ? "report_only" : "mark";
}

/**
 * Derives `RuleState` from `rule_checks` rows per HLT-AG-27_schema.md sections 5 & 12:
 * - `lastChecked`: newest day with `result === "same"`, else `rule.lastChecked`
 * - `beingChecked`: `false` when `mode === "report_only"`; otherwise `true` when
 *   the newest check that could open the page found `different` or `missing`
 * - `confirmWithOffice`: `true` when the page is closed and `lastChecked` is > 7 days ago
 */
export function computeRuleState(
  rule: RuleRecord,
  checks: RuleCheckRow[],
  today: string,
  mode: WatcherMode = getWatcherMode()
): RuleState {
  const ref = ruleRef(rule);
  const relevant = checks
    .filter((c) => c.rule === ref)
    .sort((a, b) => (a.checked_on < b.checked_on ? 1 : a.checked_on > b.checked_on ? -1 : 0));

  const newestSame = relevant.find((c) => c.result === "same");
  const lastChecked = newestSame ? newestSame.checked_on : rule.lastChecked;

  const newestOpened = relevant.find((c) => c.result !== "page_closed");
  const beingChecked =
    mode === "report_only"
      ? false
      : newestOpened !== undefined &&
        (newestOpened.result === "different" ||
          newestOpened.result === "missing");

  const newestAny = relevant[0];
  const confirmWithOffice =
    newestAny !== undefined &&
    newestAny.result === "page_closed" &&
    daysBetween(lastChecked, today) > 7;

  return {
    rule: ref,
    lastChecked,
    beingChecked,
    confirmWithOffice,
  };
}
