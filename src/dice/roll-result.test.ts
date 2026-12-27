import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import { D4, D6, RollResult, dice, type Die } from "./index.js";

describe("RollResult", () => {
  it("computes diceTotal, modifierTotal, and total from groups and modifiers", () => {
    const result = dice(2, D6)
      .plus(1, D4)
      .plus(4)
      .minus(1)
      .roll(sequenceRng([4, 6, 3]));

    expect(result.diceTotal).toBe(13);
    expect(result.modifierTotal).toBe(3);
    expect(result.total).toBe(16);
  });

  it("subtracts dice groups with sign -1 from diceTotal and total", () => {
    const result = dice(1, D6)
      .minus(2, D4)
      .plus(2)
      .roll(sequenceRng([5, 3, 4]));

    expect(result.diceTotal).toBe(-2);
    expect(result.modifierTotal).toBe(2);
    expect(result.total).toBe(0);
  });

  it("returns positive zero when added and subtracted dice cancel out", () => {
    const result = dice(1, D6).minus(1, D6).roll(sequenceRng([4, 4]));

    expect(Object.is(result.diceTotal, 0)).toBe(true);
    expect(Object.is(result.total, 0)).toBe(true);
  });

  it("returns zero totals for an empty dice roll", () => {
    const result = dice().roll(sequenceRng([]));

    expect(result.groups).toEqual([]);
    expect(result.modifiers).toEqual([]);
    expect(result.diceTotal).toBe(0);
    expect(result.modifierTotal).toBe(0);
    expect(result.total).toBe(0);
  });

  it("returns a deeply frozen RollResult instance", () => {
    const result = dice(2, D6).plus(3).roll(sequenceRng([2, 5]));

    expect(result).toBeInstanceOf(RollResult);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.groups)).toBe(true);
    expect(Object.isFrozen(result.groups[0])).toBe(true);
    expect(Object.isFrozen(result.groups[0]?.rolls)).toBe(true);
    expect(Object.isFrozen(result.modifiers)).toBe(true);
  });

  it("serializes groups and modifiers cleanly to JSON", () => {
    const result = dice(2, D6).minus(1, D4).plus(3).roll(sequenceRng([2, 5, 3]));

    expect(JSON.parse(JSON.stringify(result))).toEqual({
      groups: [
        { die: { sides: 6 }, rolls: [2, 5], sign: 1 },
        { die: { sides: 4 }, rolls: [3], sign: -1 },
      ],
      modifiers: [3],
    });
  });

  it("defaults groups and modifiers to empty arrays when constructed with no arguments", () => {
    const empty = new RollResult();

    expect(empty.groups).toEqual([]);
    expect(empty.modifiers).toEqual([]);
    expect(empty.total).toBe(0);
  });

  it("defaults modifiers to an empty array when omitted on direct RollResult construction", () => {
    const result = new RollResult([{ die: D6, rolls: [4], sign: 1 }]);

    expect(result.modifiers).toEqual([]);
    expect(result.total).toBe(4);
  });

  it("strips zero modifiers on direct RollResult construction", () => {
    const result = new RollResult([], [3, 0, -0, -2]);

    expect(result.modifiers).toEqual([3, -2]);
    expect(result.modifierTotal).toBe(1);
  });

  it.each([null, "not-an-array", new Set()])(
    "rejects non-array groups %j on direct RollResult construction",
    (badGroups) => {
      expect(() => new RollResult(badGroups as unknown as readonly never[])).toThrow(TypeError);
    },
  );

  it("rejects sparse groups array on direct RollResult construction", () => {
    const sparse = new Array(1);
    expect(() => new RollResult(sparse)).toThrow(TypeError);
  });

  it.each([null, 42, []])(
    "rejects non-object group entry %j on direct RollResult construction",
    (badGroup) => {
      expect(() => new RollResult([badGroup as never])).toThrow(TypeError);
    },
  );

  it("rejects non-Die group entry on direct RollResult construction", () => {
    expect(() => new RollResult([{ die: { sides: 6 } as Die, rolls: [3], sign: 1 }], [])).toThrow(
      TypeError,
    );
  });

  it.each([0, 2, -2, Number.NaN])(
    "rejects invalid sign %s on direct RollResult construction",
    (badSign) => {
      expect(
        () => new RollResult([{ die: D6, rolls: [3], sign: badSign as 1 | -1 }], []),
      ).toThrow(RangeError);
    },
  );

  it.each([null, "3", new Set([3])])(
    "rejects non-array rolls %j on direct RollResult construction",
    (badRolls) => {
      expect(
        () => new RollResult([{ die: D6, rolls: badRolls as unknown as readonly number[], sign: 1 }], []),
      ).toThrow(TypeError);
    },
  );

  it("rejects empty rolls on direct RollResult construction", () => {
    expect(() => new RollResult([{ die: D6, rolls: [], sign: 1 }], [])).toThrow(RangeError);
  });

  it("rejects sparse rolls array on direct RollResult construction", () => {
    const sparse = new Array<number>(1);
    expect(() => new RollResult([{ die: D6, rolls: sparse, sign: 1 }], [])).toThrow(RangeError);
  });

  it.each([0, 7, -1, 2.5, Number.NaN])(
    "rejects out-of-range or non-integer roll %s on direct RollResult construction",
    (badRoll) => {
      expect(() => new RollResult([{ die: D6, rolls: [badRoll], sign: 1 }], [])).toThrow(
        RangeError,
      );
    },
  );

  it.each([null, "12", new Set([1])])(
    "rejects non-array modifiers %j on direct RollResult construction",
    (badModifiers) => {
      expect(() => new RollResult([], badModifiers as unknown as readonly number[])).toThrow(
        TypeError,
      );
    },
  );

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid modifier %s on direct RollResult construction",
    (badModifier) => {
      expect(() => new RollResult([], [badModifier])).toThrow(RangeError);
    },
  );
});
