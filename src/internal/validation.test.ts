import { describe, expect, it } from "vitest";
import { assertNonNegativeFinite } from "./validation.js";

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
