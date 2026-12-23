import { describe, expect, it } from "vitest";
import { D4, D6, RollResult } from "./index.js";

describe("RollResult", () => {
  it("computes diceTotal, modifierTotal, and total from groups and modifiers", () => {
    const result = new RollResult(
      [
        { die: D6, rolls: [4, 6], sign: 1 },
        { die: D4, rolls: [3], sign: 1 },
      ],
      [4, -1],
    );

    expect(result.diceTotal).toBe(13);
    expect(result.modifierTotal).toBe(3);
    expect(result.total).toBe(16);
  });

  it("subtracts dice groups with sign -1 from diceTotal and total", () => {
    const result = new RollResult(
      [
        { die: D6, rolls: [5], sign: 1 },
        { die: D4, rolls: [3, 4], sign: -1 },
      ],
      [2],
    );

    expect(result.diceTotal).toBe(-2);
    expect(result.modifierTotal).toBe(2);
    expect(result.total).toBe(0);
  });

  it("returns positive zero for an empty subtracted group", () => {
    const result = new RollResult([{ die: D6, rolls: [], sign: -1 }], []);

    expect(Object.is(result.diceTotal, 0)).toBe(true);
    expect(Object.is(result.total, 0)).toBe(true);
  });

  it("returns zero totals for an empty result", () => {
    const result = new RollResult([], []);

    expect(result.groups).toEqual([]);
    expect(result.modifiers).toEqual([]);
    expect(result.diceTotal).toBe(0);
    expect(result.modifierTotal).toBe(0);
    expect(result.total).toBe(0);
  });

  it("defensively copies and freezes groups, rolls, and modifiers", () => {
    const rawRolls = [2, 5];
    const rawGroups = [{ die: D6, rolls: rawRolls, sign: 1 as const }];
    const rawModifiers = [3];

    const result = new RollResult(rawGroups, rawModifiers);
    rawRolls.push(99);
    rawGroups.push({ die: D4, rolls: [4], sign: 1 });
    rawModifiers.push(100);

    expect(result.groups).toEqual([{ die: D6, rolls: [2, 5], sign: 1 }]);
    expect(result.modifiers).toEqual([3]);
    expect(result.total).toBe(10);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.groups)).toBe(true);
    expect(Object.isFrozen(result.groups[0])).toBe(true);
    expect(Object.isFrozen(result.groups[0]?.rolls)).toBe(true);
    expect(Object.isFrozen(result.modifiers)).toBe(true);
  });
});
