import { describe, expect, it } from "vitest";
import { D4, D8, type RandomGenerator } from "../dice/index.js";
import {
  AppliedDiceModifier,
  AppliedFlatModifier,
  DiceModifierSpec,
  FlatModifierSpec,
} from "./modifiers.js";

function sequenceRng(values: readonly number[]): RandomGenerator {
  let index = 0;
  return {
    nextInt() {
      const value = values[index++];
      if (value === undefined) {
        throw new Error("Unexpected extra RNG call");
      }
      return value;
    },
  };
}

describe("AppliedFlatModifier", () => {
  it("exposes value, total, and optional source", () => {
    const mod = new AppliedFlatModifier(4, "Strength");
    expect(mod.value).toBe(4);
    expect(mod.total).toBe(4);
    expect(mod.source).toBe("Strength");
  });

  it("normalizes -0 to 0", () => {
    const mod = new AppliedFlatModifier(-0);
    expect(Object.is(mod.value, 0)).toBe(true);
    expect(mod.source).toBeUndefined();
  });

  it("rejects non-integer values", () => {
    expect(() => new AppliedFlatModifier(1.5)).toThrow(RangeError);
  });
});

describe("AppliedDiceModifier", () => {
  it("sums positive dice rolls with source", () => {
    const mod = new AppliedDiceModifier(D4, [3, 2], 1, "Bless");
    expect(mod.die).toBe(D4);
    expect(mod.rolls).toEqual([3, 2]);
    expect(mod.sign).toBe(1);
    expect(mod.source).toBe("Bless");
    expect(mod.total).toBe(5);
  });

  it("negates total for subtracted dice", () => {
    const mod = new AppliedDiceModifier(D8, [6], -1, "Cutting Words");
    expect(mod.total).toBe(-6);
  });

  it("rejects empty rolls", () => {
    expect(() => new AppliedDiceModifier(D4, [], 1)).toThrow(RangeError);
  });

  it("rejects rolls outside die bounds", () => {
    expect(() => new AppliedDiceModifier(D4, [5], 1)).toThrow(RangeError);
  });
});

describe("Modifier specs", () => {
  it("rolls a FlatModifierSpec into an AppliedFlatModifier", () => {
    const spec = new FlatModifierSpec(-2, "Exhaustion");
    const applied = spec.roll(sequenceRng([]));
    expect(applied).toBeInstanceOf(AppliedFlatModifier);
    expect(applied.total).toBe(-2);
    expect(applied.source).toBe("Exhaustion");
  });

  it("rolls a DiceModifierSpec into an AppliedDiceModifier", () => {
    const spec = new DiceModifierSpec(2, D4, -1, "Bane");
    const applied = spec.roll(sequenceRng([2, 4]));
    expect(applied).toBeInstanceOf(AppliedDiceModifier);
    expect(applied.total).toBe(-6);
    expect(applied.source).toBe("Bane");
  });

  it("rejects DiceModifierSpec with count < 1", () => {
    expect(() => new DiceModifierSpec(0, D4, 1)).toThrow(RangeError);
  });
});
