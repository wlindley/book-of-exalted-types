import { describe, expect, it } from "vitest";
import {
  D4,
  D6,
  D8,
  D10,
  D12,
  D20,
  D100,
  Die,
  type RandomGenerator,
} from "./index.js";

describe("Die", () => {
  it("stores sides for arbitrary positive integers and freezes the instance", () => {
    const d1 = new Die(1);
    const d7 = new Die(7);

    expect(d1.sides).toBe(1);
    expect(d7.sides).toBe(7);
    expect(Object.isFrozen(d7)).toBe(true);
  });

  it("throws when sides is zero", () => {
    expect(() => new Die(0)).toThrow(RangeError);
  });

  it("throws when sides is negative", () => {
    expect(() => new Die(-6)).toThrow(RangeError);
  });

  it("throws when sides is not an integer", () => {
    expect(() => new Die(4.5)).toThrow(RangeError);
  });

  it("throws when sides is NaN", () => {
    expect(() => new Die(Number.NaN)).toThrow(RangeError);
  });

  it("throws when sides is infinite", () => {
    expect(() => new Die(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("throws when sides exceeds MAX_SAFE_INTEGER", () => {
    expect(() => new Die(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });

  it("rolls using the provided RandomGenerator with [1, sides]", () => {
    let seenMin = 0;
    let seenMax = 0;
    const fakeRng: RandomGenerator = {
      nextInt(min, max) {
        seenMin = min;
        seenMax = max;
        return 5;
      },
    };

    expect(new Die(7).roll(fakeRng)).toBe(5);
    expect(seenMin).toBe(1);
    expect(seenMax).toBe(7);
  });

  it("rolls with the default RNG when omitted", () => {
    const value = D20.roll();
    expect(Number.isInteger(value)).toBe(true);
    expect(value).toBeGreaterThanOrEqual(1);
    expect(value).toBeLessThanOrEqual(20);
  });

  it("throws when RNG returns a value below 1", () => {
    const badRng: RandomGenerator = { nextInt: () => 0 };
    expect(() => D6.roll(badRng)).toThrow(RangeError);
  });

  it("throws when RNG returns a value above sides", () => {
    const badRng: RandomGenerator = { nextInt: () => 7 };
    expect(() => D6.roll(badRng)).toThrow(RangeError);
  });

  it("throws when RNG returns a non-integer", () => {
    const badRng: RandomGenerator = { nextInt: () => 2.5 };
    expect(() => D6.roll(badRng)).toThrow(RangeError);
  });

  it("exports standard polyhedral die constants", () => {
    expect(D4.sides).toBe(4);
    expect(D6.sides).toBe(6);
    expect(D8.sides).toBe(8);
    expect(D10.sides).toBe(10);
    expect(D12.sides).toBe(12);
    expect(D20.sides).toBe(20);
    expect(D100.sides).toBe(100);
  });
});
