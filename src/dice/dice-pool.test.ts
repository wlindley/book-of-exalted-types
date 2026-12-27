import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import { D4, D6, D8, Die, DicePool, dice } from "./index.js";

describe("DicePool and dice()", () => {
  it("freezes the DicePool, its groups, and its modifiers", () => {
    const pool = dice(2, D6).plus(4);

    expect(pool).toBeInstanceOf(DicePool);
    expect(Object.isFrozen(pool)).toBe(true);
    expect(Object.isFrozen(pool.groups)).toBe(true);
    expect(Object.isFrozen(pool.groups[0])).toBe(true);
    expect(Object.isFrozen(pool.modifiers)).toBe(true);
  });

  it("exposes inspectable, JSON-serializable groups and modifiers", () => {
    const pool = dice(2, D6).minus(1, D4).plus(3);

    expect(pool.groups).toEqual([
      { count: 2, die: D6, sign: 1 },
      { count: 1, die: D4, sign: -1 },
    ]);
    expect(pool.modifiers).toEqual([3]);
    expect(JSON.parse(JSON.stringify(pool))).toEqual({
      groups: [
        { count: 2, die: { sides: 6 }, sign: 1 },
        { count: 1, die: { sides: 4 }, sign: -1 },
      ],
      modifiers: [3],
    });
  });

  it.each([null, "not-an-array", new Set()])(
    "rejects non-array groups %j on direct DicePool construction",
    (badGroups) => {
      expect(() => new DicePool(badGroups as unknown as readonly never[])).toThrow(TypeError);
    },
  );

  it("rejects sparse groups array on direct DicePool construction", () => {
    const sparse = new Array(1);
    expect(() => new DicePool(sparse)).toThrow(TypeError);
  });

  it.each([null, 42, []])(
    "rejects non-object group entry %j on direct DicePool construction",
    (badGroup) => {
      expect(() => new DicePool([badGroup as never])).toThrow(TypeError);
    },
  );

  it("rejects zero dice count on direct DicePool construction", () => {
    expect(() => new DicePool([{ count: 0, die: D6, sign: 1 }])).toThrow(RangeError);
  });

  it("rejects non-Die group entry on direct DicePool construction", () => {
    expect(() => new DicePool([{ count: 1, die: { sides: 6 } as Die, sign: 1 }])).toThrow(
      TypeError,
    );
  });

  it.each([0, 2, -2, Number.NaN])(
    "rejects invalid sign %s on direct DicePool construction",
    (badSign) => {
      expect(() => new DicePool([{ count: 1, die: D6, sign: badSign as 1 | -1 }])).toThrow(
        RangeError,
      );
    },
  );

  it.each([null, "12", new Set([1])])(
    "rejects non-array modifiers %j on direct DicePool construction",
    (badModifiers) => {
      expect(() => new DicePool([], badModifiers as unknown as readonly number[])).toThrow(
        TypeError,
      );
    },
  );

  it("rejects non-integer modifier on direct DicePool construction", () => {
    expect(() => new DicePool([], [1.5])).toThrow(RangeError);
  });

  it("strips zero modifiers on direct DicePool construction", () => {
    const pool = new DicePool([], [3, 0, -0, -1]);

    expect(pool.modifiers).toEqual([3, -1]);
  });

  it("rejects non-Die in plus()", () => {
    expect(() => dice().plus(1, { sides: 6 } as Die)).toThrow(TypeError);
  });

  it("rejects non-Die in plus() even when count is zero", () => {
    expect(() => dice().plus(0, null as unknown as Die)).toThrow(TypeError);
  });

  it("rejects explicit undefined die in 2-argument plus()", () => {
    expect(() => dice().plus(2, undefined as unknown as Die)).toThrow(TypeError);
  });

  it("rejects non-Die in minus()", () => {
    expect(() => dice().minus(1, null as unknown as Die)).toThrow(TypeError);
  });

  it("rejects non-Die in minus() even when count is zero", () => {
    expect(() => dice().minus(0, null as unknown as Die)).toThrow(TypeError);
  });

  it("rejects explicit undefined die in 2-argument minus()", () => {
    expect(() => dice().minus(2, undefined as unknown as Die)).toThrow(TypeError);
  });

  it("rejects non-Die in dice() even when count is zero", () => {
    expect(() => dice(0, null as unknown as Die)).toThrow(TypeError);
  });

  it("rejects partial dice() call missing die", () => {
    expect(() => (dice as (count?: number, die?: Die) => DicePool)(2)).toThrow(TypeError);
  });

  it("rejects partial dice() call missing count", () => {
    expect(() => (dice as (count?: number, die?: Die) => DicePool)(undefined, D6)).toThrow(
      RangeError,
    );
  });

  it("rolls an empty pool to zero", () => {
    const result = dice().roll(sequenceRng([]));

    expect(result.groups).toEqual([]);
    expect(result.modifiers).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("initializes a pool with dice(count, die)", () => {
    const result = dice(3, D6).roll(sequenceRng([2, 5, 6]));

    expect(result.groups).toEqual([{ die: D6, rolls: [2, 5, 6], sign: 1 }]);
    expect(result.diceTotal).toBe(13);
    expect(result.total).toBe(13);
  });

  it("rolls mixed dice including arbitrary face counts", () => {
    const d3 = new Die(3);
    const result = dice(2, D8)
      .plus(1, D4)
      .plus(2, d3)
      .roll(sequenceRng([7, 3, 4, 1, 3]));

    expect(result.groups).toEqual([
      { die: D8, rolls: [7, 3], sign: 1 },
      { die: D4, rolls: [4], sign: 1 },
      { die: d3, rolls: [1, 3], sign: 1 },
    ]);
    expect(result.modifiers).toEqual([]);
    expect(result.diceTotal).toBe(18);
    expect(result.total).toBe(18);
  });

  it("subtracts dice with minus(count, die)", () => {
    const result = dice(1, D8)
      .plus(3)
      .minus(1, D6)
      .roll(sequenceRng([6, 4]));

    expect(result.groups).toEqual([
      { die: D8, rolls: [6], sign: 1 },
      { die: D6, rolls: [4], sign: -1 },
    ]);
    expect(result.diceTotal).toBe(2);
    expect(result.modifierTotal).toBe(3);
    expect(result.total).toBe(5);
  });

  it("rolls a pool with only subtracted dice to a negative total", () => {
    const result = dice().minus(2, D4).roll(sequenceRng([3, 2]));

    expect(result.groups).toEqual([{ die: D4, rolls: [3, 2], sign: -1 }]);
    expect(result.diceTotal).toBe(-5);
    expect(result.total).toBe(-5);
  });

  it("adds positive modifiers with plus()", () => {
    const result = dice(1, D8).plus(4).plus(2).roll(sequenceRng([5]));

    expect(result.modifiers).toEqual([4, 2]);
    expect(result.modifierTotal).toBe(6);
    expect(result.total).toBe(11);
  });

  it("subtracts positive modifiers with minus()", () => {
    const result = dice(1, D8).minus(2).minus(1).roll(sequenceRng([5]));

    expect(result.modifiers).toEqual([-2, -1]);
    expect(result.modifierTotal).toBe(-3);
    expect(result.total).toBe(2);
  });

  it("adds negative modifiers with plus()", () => {
    const result = dice(1, D8).plus(-3).roll(sequenceRng([5]));

    expect(result.modifiers).toEqual([-3]);
    expect(result.modifierTotal).toBe(-3);
    expect(result.total).toBe(2);
  });

  it("subtracts negative modifiers as addition with minus()", () => {
    const result = dice(1, D8).minus(-3).roll(sequenceRng([5]));

    expect(result.modifiers).toEqual([3]);
    expect(result.modifierTotal).toBe(3);
    expect(result.total).toBe(8);
  });

  it("treats dice(0, die) as an empty pool", () => {
    expect(dice(0, D6)).toBe(dice());
  });

  it("treats plus(0, die) as a no-op on a non-empty pool", () => {
    const base = dice(1, D6).plus(2);
    expect(base.plus(0, D8)).toBe(base);
  });

  it("treats minus(0, die) as a no-op on a non-empty pool", () => {
    const base = dice(1, D6).plus(2);
    expect(base.minus(0, D8)).toBe(base);
  });

  it("treats plus(0) as a no-op on a non-empty pool", () => {
    const base = dice(1, D6).plus(2);
    expect(base.plus(0)).toBe(base);
    expect(base.plus(-0)).toBe(base);
  });

  it("treats minus(0) as a no-op on a non-empty pool", () => {
    const base = dice(1, D6).plus(2);
    expect(base.minus(0)).toBe(base);
    expect(base.minus(-0)).toBe(base);
  });

  it("is immutable and reusable across multiple rolls", () => {
    const base = dice(2, D6).plus(4);
    const boosted = base.plus(2);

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

  it("throws when dice(count, die) count is negative", () => {
    expect(() => dice(-1, D6)).toThrow(RangeError);
  });

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "throws when plus(%s, die) count is invalid",
    (badCount) => {
      expect(() => dice().plus(badCount, D6)).toThrow(RangeError);
    },
  );

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "throws when minus(%s, die) count is invalid",
    (badCount) => {
      expect(() => dice().minus(badCount, D6)).toThrow(RangeError);
    },
  );

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "throws when plus(%s) modifier is invalid",
    (badModifier) => {
      expect(() => dice().plus(badModifier)).toThrow(RangeError);
    },
  );

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "throws when minus(%s) modifier is invalid",
    (badModifier) => {
      expect(() => dice().minus(badModifier)).toThrow(RangeError);
    },
  );

  it("doubles positive dice counts while leaving modifiers untouched", () => {
    const result = dice(1, D8)
      .plus(2, D6)
      .plus(4)
      .doubleDice()
      .roll(sequenceRng([5, 7, 1, 2, 3, 4]));

    expect(result.groups).toEqual([
      { die: D8, rolls: [5, 7], sign: 1 },
      { die: D6, rolls: [1, 2, 3, 4], sign: 1 },
    ]);
    expect(result.modifiers).toEqual([4]);
    expect(result.diceTotal).toBe(22);
    expect(result.total).toBe(26);
  });

  it("leaves subtracted dice untouched when doubling", () => {
    const result = dice(1, D8)
      .plus(3)
      .minus(1, D6)
      .doubleDice()
      .roll(sequenceRng([6, 4, 5]));

    expect(result.groups).toEqual([
      { die: D8, rolls: [6, 4], sign: 1 },
      { die: D6, rolls: [5], sign: -1 },
    ]);
    expect(result.diceTotal).toBe(5);
    expect(result.total).toBe(8);
  });

  it("does not mutate the original pool when doubling", () => {
    const base = dice(1, D8).plus(2);
    const doubled = base.doubleDice();

    expect(base.roll(sequenceRng([5])).total).toBe(7);
    expect(doubled.roll(sequenceRng([5, 6])).total).toBe(13);
  });

  it("allows composing additional dice after doubling", () => {
    const result = dice(1, D8)
      .plus(2)
      .doubleDice()
      .plus(1, D6)
      .roll(sequenceRng([4, 5, 3]));

    expect(result.groups).toEqual([
      { die: D8, rolls: [4, 5], sign: 1 },
      { die: D6, rolls: [3], sign: 1 },
    ]);
    expect(result.total).toBe(14);
  });

  it("treats doubling an empty pool as a no-op (returns the same frozen instance)", () => {
    const empty = dice();

    expect(empty.doubleDice()).toBe(empty);
  });

  it("treats doubling a modifier-only pool as a no-op (returns the same frozen instance)", () => {
    const pool = dice().plus(5);

    expect(pool.doubleDice()).toBe(pool);
  });

  it("treats doubling a negative-dice-only pool as a no-op (returns the same frozen instance)", () => {
    const pool = dice().minus(1, D6);

    expect(pool.doubleDice()).toBe(pool);
  });

  it("allows doubling the largest count whose double is a safe integer", () => {
    const maxDoublable = Math.floor(Number.MAX_SAFE_INTEGER / 2);

    expect(() => dice(maxDoublable, D6).doubleDice()).not.toThrow();
  });

  it("throws when doubling positive dice exceeds MAX_SAFE_INTEGER", () => {
    const overflowCount = Math.floor(Number.MAX_SAFE_INTEGER / 2) + 1;

    expect(() => dice(overflowCount, D6).doubleDice()).toThrow(RangeError);
  });
});
