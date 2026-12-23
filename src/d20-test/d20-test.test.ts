import { describe, expect, it } from "vitest";
import { D4, D8 } from "../dice/index.js";
import { D20Test, d20Test } from "./d20-test.js";
import { DiceModifierSpec, FlatModifierSpec } from "./modifiers.js";
import { RerollFacesRule } from "./reroll-rule.js";
import {
  HighestDiePolicy,
  LowestDiePolicy,
  SINGLE_D20_POLICY,
  type D20SelectionPolicy,
} from "./selection-policy.js";

class FurthestFromPolicy implements D20SelectionPolicy {
  readonly dieCount = 2;
  constructor(readonly pivot: number) {
    Object.freeze(this);
  }
  selectSlot(values: readonly number[]): number {
    return Math.abs(values[1]! - this.pivot) > Math.abs(values[0]! - this.pivot)
      ? 1
      : 0;
  }
}

describe("d20Test and D20Test", () => {
  it("creates an empty default D20Test", () => {
    const test = d20Test();
    expect(test).toBeInstanceOf(D20Test);
    expect(test.context).toBeUndefined();
    expect(test.modifierSpecs).toEqual([]);
    expect(test.selectionPolicy).toBe(SINGLE_D20_POLICY);
    expect(test.hasAdvantage).toBe(false);
    expect(test.hasDisadvantage).toBe(false);
    expect(test.floor).toBeUndefined();
    expect(test.fixedD20).toBeUndefined();
  });

  it("initializes with typed context and updates immutably via withContext", () => {
    const initial = d20Test({ actorId: "a1" });
    const updated = initial.withContext({ actorId: "a2", tag: 2 });
    expect(initial.context).toEqual({ actorId: "a1" });
    expect(updated.context).toEqual({ actorId: "a2", tag: 2 });
  });

  it("adds and subtracts labeled flat and dice modifiers immutably", () => {
    const base = d20Test();
    const built = base
      .plus(5, "Strength")
      .minus(2, "Exhaustion")
      .plus(1, D4, "Bless")
      .minus(2, D8, "Bane");
    expect(base.modifierSpecs).toHaveLength(0);
    expect(built.modifierSpecs).toEqual([
      new FlatModifierSpec(5, "Strength"),
      new FlatModifierSpec(-2, "Exhaustion"),
      new DiceModifierSpec(1, D4, 1, "Bless"),
      new DiceModifierSpec(2, D8, -1, "Bane"),
    ]);
  });

  it("treats plus(0) as a no-op", () => {
    const base = d20Test();
    expect(base.plus(0, "Ignored")).toBe(base);
  });

  it("treats minus(0) as a no-op", () => {
    const base = d20Test();
    expect(base.minus(0, "Ignored")).toBe(base);
  });

  it("treats plus(0, die) as a no-op", () => {
    const base = d20Test();
    expect(base.plus(0, D4, "Ignored")).toBe(base);
  });

  it("treats minus(0, die) as a no-op", () => {
    const base = d20Test();
    expect(base.minus(0, D4, "Ignored")).toBe(base);
  });

  it("rejects negative dice counts in plus", () => {
    expect(() => d20Test().plus(-1, D4)).toThrow(RangeError);
  });

  it("rejects negative dice counts in minus", () => {
    expect(() => d20Test().minus(-1, D4)).toThrow(RangeError);
  });

  it("rejects non-integer flat modifier in plus", () => {
    expect(() => d20Test().plus(1.5)).toThrow(RangeError);
  });

  it("rejects non-integer flat modifier in minus", () => {
    expect(() => d20Test().minus(NaN)).toThrow(RangeError);
  });

  it("applies max-wins generalized advantage with optional labels", () => {
    const adv = d20Test().withAdvantage().withAdvantage(3, "Elven Accuracy");
    expect(adv.hasAdvantage).toBe(true);
    expect(adv.hasDisadvantage).toBe(false);
    expect(adv.advantageSources).toEqual([
      { count: 2 },
      { count: 3, source: "Elven Accuracy" },
    ]);
    expect(adv.selectionPolicy).toEqual(new HighestDiePolicy(3));
  });

  it("applies max-wins generalized disadvantage", () => {
    const disadv = d20Test().withDisadvantage(4, "Curse").withDisadvantage("Prone");
    expect(disadv.hasDisadvantage).toBe(true);
    expect(disadv.selectionPolicy).toEqual(new LowestDiePolicy(4));
  });

  it("cancels advantage and disadvantage per 5e rules while keeping sources", () => {
    const cancelled = d20Test()
      .withAdvantage(3, "Elven Accuracy")
      .withAdvantage("Help")
      .withDisadvantage("Prone");
    expect(cancelled.hasAdvantage).toBe(false);
    expect(cancelled.hasDisadvantage).toBe(false);
    expect(cancelled.selectionPolicy).toBe(SINGLE_D20_POLICY);
    expect(cancelled.advantageSources).toHaveLength(2);
    expect(cancelled.disadvantageSources).toHaveLength(1);
  });

  it("rejects advantage count below 2", () => {
    expect(() => d20Test().withAdvantage(1)).toThrow(RangeError);
  });

  it("rejects disadvantage count below 2", () => {
    expect(() => d20Test().withDisadvantage(1)).toThrow(RangeError);
  });

  it("lets a custom selection policy override advantage and disadvantage", () => {
    const custom = new FurthestFromPolicy(10);
    const test = d20Test().withAdvantage("Help").withSelectionPolicy(custom);
    expect(test.customSelectionPolicy).toBe(custom);
    expect(test.selectionPolicy).toBe(custom);
  });

  it("rejects custom selection policies with invalid dieCount", () => {
    const bad: D20SelectionPolicy = { dieCount: 0, selectSlot: () => 0 };
    expect(() => d20Test().withSelectionPolicy(bad)).toThrow(RangeError);
  });

  it("tracks multiple floors and selects the highest floor", () => {
    const test = d20Test()
      .withFloor(10)
      .withFloor(12, "Mastery")
      .withFloor(8, "Minor");
    expect(test.floors).toHaveLength(3);
    expect(test.floor).toEqual({ minValue: 12, source: "Mastery" });
  });

  it("rejects floor below 1", () => {
    expect(() => d20Test().withFloor(0)).toThrow(RangeError);
  });

  it("rejects floor above 20", () => {
    expect(() => d20Test().withFloor(21)).toThrow(RangeError);
  });

  it("records reroll rules", () => {
    const rule = new RerollFacesRule([1], { source: "Halfling Luck" });
    expect(d20Test().withRerollRule(rule).rerollRules).toEqual([rule]);
  });

  it("records fixed d20 with or without a source label", () => {
    expect(d20Test().withFixedD20(12).fixedD20).toEqual({ value: 12 });
    expect(d20Test().withFixedD20(17, "Portent").fixedD20).toEqual({
      value: 17,
      source: "Portent",
    });
  });

  it("rejects fixed d20 below 1", () => {
    expect(() => d20Test().withFixedD20(0)).toThrow(RangeError);
  });

  it("rejects fixed d20 above 20", () => {
    expect(() => d20Test().withFixedD20(21)).toThrow(RangeError);
  });
});
