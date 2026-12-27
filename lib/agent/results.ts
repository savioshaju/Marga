import type { TestResult, TrialResult } from "./types";

/**
 * Results of the tests that people run by hand on a phone, and of the timed trial with five people.
 * Only real results go in here, never examples. The proof page shows each part as soon as it has one.
 *
 *   testResults:  { test: "test_4", lang: "hi", passed: true, ranOn: "2026-12-27" }
 *   trialResults: { person: 1, searchSeconds: 0, appSeconds: 0 }
 */
export const testResults: TestResult[] = [];
export const trialResults: TrialResult[] = [];
