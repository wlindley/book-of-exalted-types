import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import { D4, D6, RollResult, dice } from "./index.js";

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
    expect(result.groups[0]).toBeDefined();
    expect(Object.isFrozen(result.groups[0])).toBe(true);
    expect(result.groups[0]?.rolls).toBeDefined();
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
});
