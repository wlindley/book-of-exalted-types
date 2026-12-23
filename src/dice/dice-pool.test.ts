import { describe, expect, it } from "vitest";
import {
  D4,
  D6,
  D8,
  Die,
  DicePool,
  dice,
  type RandomGenerator,
} from "./index.js";

function sequenceRng(values: readonly number[]): RandomGenerator {
  let index = 0;
  return {
    nextInt() {
      const value = values[index];
      if (value === undefined) {
        throw new Error("Unexpected extra RNG call");
      }
      index += 1;
      return value;
    },
  };
}

describe("DicePool and dice()", () => {
  it("rolls an empty pool to zero", () => {
    const result = dice().roll(sequenceRng([]));

    expect(result.groups).toEqual([]);
    expect(result.modifiers).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("initializes a pool with dice(count, die)", () => {
    const result = dice(3, D6).roll(sequenceRng([2, 5, 6]));

    expect(result.groups).toEqual([{ die: D6, rolls: [2, 5, 6] }]);
    expect(result.diceTotal).toBe(13);
    expect(result.total).toBe(13);
  });

  it("rolls mixed dice including arbitrary face counts with positive and negative modifiers", () => {
    const d3 = new Die(3);
    const result = dice(2, D8)
      .plus(1, D4)
      .plus(2, d3)
      .plus(4)
      .minus(1)
      .plus(-2)
      .roll(sequenceRng([7, 3, 4, 1, 3]));

    expect(result.groups).toEqual([
      { die: D8, rolls: [7, 3] },
      { die: D4, rolls: [4] },
      { die: d3, rolls: [1, 3] },
    ]);
    expect(result.modifiers).toEqual([4, -1, -2]);
    expect(result.diceTotal).toBe(18);
    expect(result.modifierTotal).toBe(1);
    expect(result.total).toBe(19);
  });

  it("treats zero count and zero modifiers as no-ops", () => {
    const pool = dice(0, D6).plus(0, D8).plus(0).plus(-0).minus(0).minus(-0);
    const result = pool.roll(sequenceRng([]));

    expect(result.groups).toEqual([]);
    expect(result.modifiers).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("supports subtracting a negative modifier as addition", () => {
    const result = dice().minus(-3).roll(sequenceRng([]));

    expect(result.modifiers).toEqual([3]);
    expect(result.total).toBe(3);
  });

  it("is immutable and reusable across multiple rolls", () => {
    const base = dice(2, D6).plus(4);
    const boosted = base.plus(2);

    expect(base).toBeInstanceOf(DicePool);
    expect(Object.isFrozen(base)).toBe(true);
    expect(base.roll(sequenceRng([1, 2])).total).toBe(7);
    expect(base.roll(sequenceRng([6, 6])).total).toBe(16);
    expect(boosted.roll(sequenceRng([1, 2])).total).toBe(9);
  });

  it("uses the default RNG when roll() is called without arguments", () => {
    const result = dice(2, D6).plus(1).roll();

    expect(result.groups).toHaveLength(1);
    expect(result.groups[0]?.rolls).toHaveLength(2);
    expect(result.total).toBeGreaterThanOrEqual(3);
    expect(result.total).toBeLessThanOrEqual(13);
  });

  it("throws when dice count is negative", () => {
    expect(() => dice(-1, D6)).toThrow(RangeError);
    expect(() => dice().plus(-1, D6)).toThrow(RangeError);
  });

  it("throws when dice count is not a safe integer", () => {
    expect(() => dice().plus(1.5, D6)).toThrow(RangeError);
    expect(() => dice().plus(Number.NaN, D6)).toThrow(RangeError);
    expect(() => dice().plus(Number.MAX_SAFE_INTEGER + 1, D6)).toThrow(RangeError);
  });

  it("throws when plus modifier is not a safe integer", () => {
    expect(() => dice().plus(1.5)).toThrow(RangeError);
    expect(() => dice().plus(Number.NaN)).toThrow(RangeError);
    expect(() => dice().plus(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("throws when minus modifier is not a safe integer", () => {
    expect(() => dice().minus(1.5)).toThrow(RangeError);
    expect(() => dice().minus(Number.NaN)).toThrow(RangeError);
  });
});
