import { describe, expect, it } from "vitest";
import { SystemRandom } from "./index.js";

describe("SystemRandom", () => {
  const rng = new SystemRandom();

  it("returns the exact value when min equals max", () => {
    expect(rng.nextInt(5, 5)).toBe(5);
    expect(rng.nextInt(-3, -3)).toBe(-3);
  });

  it("normalizes negative zero to zero", () => {
    expect(Object.is(rng.nextInt(-0, -0), 0)).toBe(true);
  });

  it("returns integers within the inclusive range", () => {
    for (let i = 0; i < 100; i++) {
      const value = rng.nextInt(1, 6);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
    }
  });

  it("supports negative ranges", () => {
    for (let i = 0; i < 50; i++) {
      const value = rng.nextInt(-2, 2);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThanOrEqual(2);
    }
  });

  it("throws when min is not an integer", () => {
    expect(() => rng.nextInt(1.5, 6)).toThrow(RangeError);
  });

  it("throws when min is NaN", () => {
    expect(() => rng.nextInt(Number.NaN, 6)).toThrow(RangeError);
  });

  it("throws when min is infinite", () => {
    expect(() => rng.nextInt(Number.NEGATIVE_INFINITY, 6)).toThrow(RangeError);
  });

  it("throws when min is below MIN_SAFE_INTEGER", () => {
    expect(() => rng.nextInt(Number.MIN_SAFE_INTEGER - 1, 6)).toThrow(RangeError);
  });

  it("throws when max is not an integer", () => {
    expect(() => rng.nextInt(1, 6.5)).toThrow(RangeError);
  });

  it("throws when max is NaN", () => {
    expect(() => rng.nextInt(1, Number.NaN)).toThrow(RangeError);
  });

  it("throws when max is infinite", () => {
    expect(() => rng.nextInt(1, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("throws when max exceeds MAX_SAFE_INTEGER", () => {
    expect(() => rng.nextInt(1, Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });

  it("throws when min is greater than max", () => {
    expect(() => rng.nextInt(6, 1)).toThrow(RangeError);
  });

  it("throws when the range span exceeds safe integer precision", () => {
    expect(() => rng.nextInt(0, Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
  });
});
