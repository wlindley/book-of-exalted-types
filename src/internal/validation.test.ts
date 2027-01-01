import { describe, expect, it } from "vitest";
import {
  assertD20Face,
  assertNonEmptyString,
  assertNonNegativeFinite,
  assertSafeInteger,
  assertSafeIntegerAtLeast,
} from "./validation.js";

describe("assertSafeInteger", () => {
  it("accepts safe integers", () => {
    expect(() => assertSafeInteger(-3, "bonus")).not.toThrow();
  });

  it("rejects non-integers", () => {
    expect(() => assertSafeInteger(1.5, "bonus")).toThrow(RangeError);
  });
});

describe("assertSafeIntegerAtLeast", () => {
  it("accepts integers at the minimum", () => {
    expect(() => assertSafeIntegerAtLeast(0, 0, "count")).not.toThrow();
  });

  it("rejects integers below the minimum", () => {
    expect(() => assertSafeIntegerAtLeast(-1, 0, "count")).toThrow(RangeError);
  });
});

describe("assertNonNegativeFinite", () => {
  it("returns positive finite numbers unchanged", () => {
    expect(assertNonNegativeFinite(2.5, "weight")).toBe(2.5);
  });

  it("normalizes negative zero to positive zero", () => {
    expect(Object.is(assertNonNegativeFinite(-0, "weight"), 0)).toBe(true);
  });

  it("rejects negative numbers", () => {
    expect(() => assertNonNegativeFinite(-0.5, "weight")).toThrow(RangeError);
  });

  it("rejects NaN", () => {
    expect(() => assertNonNegativeFinite(Number.NaN, "weight")).toThrow(RangeError);
  });

  it("rejects positive infinity", () => {
    expect(() => assertNonNegativeFinite(Number.POSITIVE_INFINITY, "weight")).toThrow(RangeError);
  });
});

describe("assertD20Face", () => {
  it("accepts 1", () => {
    expect(() => assertD20Face(1, "face")).not.toThrow();
  });

  it("accepts 20", () => {
    expect(() => assertD20Face(20, "face")).not.toThrow();
  });

  it("rejects 0", () => {
    expect(() => assertD20Face(0, "face")).toThrow(RangeError);
  });

  it("rejects 21", () => {
    expect(() => assertD20Face(21, "face")).toThrow(RangeError);
  });

  it("rejects non-integers", () => {
    expect(() => assertD20Face(10.5, "face")).toThrow(RangeError);
  });
});

describe("assertNonEmptyString", () => {
  it("returns trimmed non-empty strings", () => {
    expect(assertNonEmptyString("  Longsword  ", "name")).toBe("Longsword");
  });

  it("rejects empty strings", () => {
    expect(() => assertNonEmptyString("", "name")).toThrow(RangeError);
  });

  it("rejects whitespace-only strings", () => {
    expect(() => assertNonEmptyString("   ", "name")).toThrow(RangeError);
  });
});
