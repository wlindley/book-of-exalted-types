import { describe, expect, it } from "vitest";
import { STANDARD_SENSES, Sense, isStandardSense, sense } from "./index.js";

describe("Sense", () => {
  it("exposes all 4 SRD senses as a frozen tuple", () => {
    expect(STANDARD_SENSES).toEqual([
      Sense.BLINDSIGHT,
      Sense.DARKVISION,
      Sense.TREMORSENSE,
      Sense.TRUESIGHT,
    ]);
    expect(Object.isFrozen(STANDARD_SENSES)).toBe(true);
    expect(Object.isFrozen(Sense)).toBe(true);
  });

  it.each(STANDARD_SENSES)("recognizes standard sense %s", (standard) => {
    expect(isStandardSense(standard)).toBe(true);
  });

  it("normalizes custom sense names", () => {
    const custom = sense("  Devil's   Sight ");
    expect(custom).toBe("devil's sight");
    expect(isStandardSense(custom)).toBe(false);
  });

  it("recognizes normalized names matching a standard sense", () => {
    expect(isStandardSense(sense("  DARKVISION "))).toBe(true);
  });

  it("rejects empty sense names", () => {
    expect(() => sense("   ")).toThrow(RangeError);
  });
});
