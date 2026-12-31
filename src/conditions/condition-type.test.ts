import { describe, expect, it } from "vitest";
import {
  Condition,
  STANDARD_CONDITIONS,
  condition,
  isStandardCondition,
} from "./index.js";

describe("Condition", () => {
  it("exposes all 15 SRD 5.2.1 standard conditions as frozen lowercase strings", () => {
    expect(Object.isFrozen(Condition)).toBe(true);
    expect(Object.isFrozen(STANDARD_CONDITIONS)).toBe(true);
    expect(STANDARD_CONDITIONS).toEqual([
      "blinded", "charmed", "deafened", "exhaustion", "frightened",
      "grappled", "incapacitated", "invisible", "paralyzed", "petrified",
      "poisoned", "prone", "restrained", "stunned", "unconscious",
    ]);
  });

  it("normalizes custom condition names", () => {
    expect(condition("  Blood   Cursed  ")).toBe("blood cursed");
  });

  it("rejects empty or whitespace-only condition names", () => {
    expect(() => condition("   ")).toThrow(RangeError);
  });

  it("identifies standard conditions with isStandardCondition", () => {
    expect(isStandardCondition(Condition.PARALYZED)).toBe(true);
  });

  it("identifies custom conditions as non-standard with isStandardCondition", () => {
    expect(isStandardCondition(condition("Dazed"))).toBe(false);
  });
});
