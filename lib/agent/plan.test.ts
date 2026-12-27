import { describe, expect, it } from "vitest";
import { planTests } from "../planner/tests";
import { agentTests } from "./tests";

describe("Vishakh planner & agent integration tests", () => {
  it("passes all planTests()", () => {
    const results = planTests();
    for (const r of results) {
      expect(r.passed, `${r.name}: wanted ${r.wanted}, got ${r.got}`).toBe(true);
    }
  });

  it("passes all agentTests()", async () => {
    const results = await agentTests();
    for (const r of results) {
      expect(r.passed, `${r.name}: wanted ${r.wanted}, got ${r.got}`).toBe(true);
    }
  });
});
