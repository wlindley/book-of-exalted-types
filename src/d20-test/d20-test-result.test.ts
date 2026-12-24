import { describe, expect, it } from "vitest";
import { D4, D8, type RandomGenerator } from "../dice/index.js";
import { d20Test } from "./d20-test.js";
import { ReplacedD20Step, RerollD20Step } from "./d20-slot.js";
import { RerollFacesRule } from "./reroll-rule.js";
import { D20TestResolver } from "./resolver.js";
import type { D20SelectionPolicy } from "./selection-policy.js";

function sequenceRng(values: readonly number[]): RandomGenerator {
  let index = 0;
  return {
    nextInt() {
      const value = values[index++];
      if (value === undefined) throw new Error("Unexpected extra RNG call");
      return value;
    },
  };
}

function resolveWith(values: readonly number[]) {
  return new D20TestResolver(sequenceRng(values));
}

describe("D20TestResult via D20TestResolver", () => {
  it("rolls a standard check with flat and dice modifiers", async () => {
    const test = d20Test({ id: "c1" })
      .plus(5, "Strength")
      .plus(1, D4, "Bless")
      .minus(1, D4, "Bane");
    const result = await resolveWith([14, 3, 2]).resolve(test);
    expect(result.context).toEqual({ id: "c1" });
    expect(result.rawD20).toBe(14);
    expect(result.effectiveD20).toBe(14);
    expect(result.isFloorApplied).toBe(false);
    expect(result.isNatural1).toBe(false);
    expect(result.isNatural20).toBe(false);
    expect(result.modifierTotal).toBe(6);
    expect(result.total).toBe(20);
  });

  it("keeps raw natural 1 distinct from floored effectiveD20", async () => {
    const test = d20Test().plus(4).withFloor(10, "Reliable Talent");
    const result = await resolveWith([1]).resolve(test);
    expect(result.rawD20).toBe(1);
    expect(result.isNatural1).toBe(true);
    expect(result.effectiveD20).toBe(10);
    expect(result.isFloorApplied).toBe(true);
    expect(result.total).toBe(14);
  });

  it("detects natural 20 on chosen slot under triple advantage", async () => {
    const test = d20Test().withAdvantage(3, "Elven Accuracy");
    const result = await resolveWith([4, 20, 11]).resolve(test);
    expect(result.selectedSlotIndex).toBe(1);
    expect(result.selectedSlot.value).toBe(20);
    expect(result.isNatural20).toBe(true);
  });

  it("applies automatic reroll rules once per roll under advantage", async () => {
    const test = d20Test()
      .withAdvantage("Help")
      .withRerollRule(new RerollFacesRule([1], { source: "Halfling Luck" }));
    const result = await resolveWith([1, 1, 16]).resolve(test);
    expect(result.slots[0]?.initialValue).toBe(1);
    expect(result.slots[0]?.value).toBe(16);
    expect(result.slots[0]?.steps[1]).toBeInstanceOf(RerollD20Step);
    expect(result.slots[1]?.value).toBe(1);
    expect(result.rawD20).toBe(16);
  });

  it("bypasses RNG and reroll rules when fixedD20 is set", async () => {
    const custom: D20SelectionPolicy = { dieCount: 2, selectSlot: () => 0 };
    const test = d20Test()
      .withSelectionPolicy(custom)
      .withRerollRule(new RerollFacesRule([1]))
      .withFixedD20(1, "Portent")
      .plus(3);
    const result = await resolveWith([]).resolve(test);
    expect(result.slots).toHaveLength(1);
    expect(result.slots[0]?.steps[0]).toBeInstanceOf(ReplacedD20Step);
    expect(result.rawD20).toBe(1);
    expect(result.total).toBe(4);
  });

  it("adds and subtracts post-roll flat and dice modifiers immutably", async () => {
    const base = await resolveWith([10]).resolve(d20Test().plus(2));
    const updated = base
      .plus(3, "Aura")
      .minus(1, "Penalty")
      .plus(1, D8, { rng: sequenceRng([6]), source: "Bardic Inspiration" })
      .minus(1, D4, { rng: sequenceRng([2]), source: "Cutting Words" });
    expect(base.total).toBe(12);
    expect(updated.total).toBe(18);
  });

  it("treats zero post-roll plus(0) as a no-op", async () => {
    const base = await resolveWith([10]).resolve(d20Test());
    expect(base.plus(0)).toBe(base);
  });

  it("treats zero post-roll minus(0) as a no-op", async () => {
    const base = await resolveWith([10]).resolve(d20Test());
    expect(base.minus(0)).toBe(base);
  });

  it("treats zero post-roll plus(0, die) as a no-op", async () => {
    const base = await resolveWith([10]).resolve(d20Test());
    expect(base.plus(0, D8)).toBe(base);
  });

  it("treats zero post-roll minus(0, die) as a no-op", async () => {
    const base = await resolveWith([10]).resolve(d20Test());
    expect(base.minus(0, D8)).toBe(base);
  });

  it("rerolls a single die slot and dynamically recomputes selection", async () => {
    const base = await resolveWith([3, 14]).resolve(d20Test().withAdvantage("Help"));
    const rerolled = base.rerollDie(0, {
      rng: sequenceRng([19]),
      source: "Heroic Inspiration",
    });
    expect(base.selectedSlotIndex).toBe(1);
    expect(rerolled.selectedSlotIndex).toBe(0);
    expect(rerolled.rawD20).toBe(19);
    expect(rerolled.slots[0]?.initialValue).toBe(3);
  });

  it("replaces a single die slot and dynamically recomputes selection", async () => {
    const base = await resolveWith([19, 14]).resolve(d20Test().withAdvantage("Help"));
    const replaced = base.replaceDie(0, 2, "Portent");
    expect(replaced.selectedSlotIndex).toBe(1);
    expect(replaced.rawD20).toBe(14);
  });

  it("rerolls all slots while preserving per-slot history", async () => {
    const base = await resolveWith([3, 14]).resolve(d20Test().withAdvantage("Help"));
    const allRerolled = base.rerollAll({ rng: sequenceRng([8, 12]), source: "Indomitable" });
    expect(allRerolled.slots[0]?.initialValue).toBe(3);
    expect(allRerolled.slots[0]?.value).toBe(8);
    expect(allRerolled.slots[1]?.value).toBe(12);
    expect(allRerolled.rawD20).toBe(12);
  });

  it("rejects out-of-range slotIndex in rerollDie", async () => {
    const base = await resolveWith([10]).resolve(d20Test());
    expect(() => base.rerollDie(1)).toThrow(RangeError);
  });

  it("rejects negative slotIndex in replaceDie", async () => {
    const base = await resolveWith([10]).resolve(d20Test());
    expect(() => base.replaceDie(-1, 10)).toThrow(RangeError);
  });

  it("rejects custom selectionPolicy returning an out-of-range slot index", async () => {
    const badPolicy: D20SelectionPolicy = { dieCount: 1, selectSlot: () => 5 };
    const result = await resolveWith([10]).resolve(d20Test().withSelectionPolicy(badPolicy));
    expect(() => result.selectedSlotIndex).toThrow(RangeError);
  });

  it("rejects reroll rule returning an out-of-range slot index", async () => {
    const badRule = { selectSlotsToReroll: () => [9] };
    await expect(resolveWith([10]).resolve(d20Test().withRerollRule(badRule))).rejects.toThrow(
      RangeError,
    );
  });

  it("defaults rng to SystemRandom for post-roll dice modifier", async () => {
    const withDie = (await resolveWith([10]).resolve(d20Test())).plus(1, D4);
    expect(withDie.total).toBeGreaterThanOrEqual(11);
    expect(withDie.total).toBeLessThanOrEqual(14);
  });

  it("defaults rng to SystemRandom for rerollDie", async () => {
    const rerolled = (await resolveWith([10]).resolve(d20Test())).rerollDie(0);
    expect(rerolled.rawD20).toBeGreaterThanOrEqual(1);
    expect(rerolled.rawD20).toBeLessThanOrEqual(20);
  });

  it("defaults rng to SystemRandom for rerollAll", async () => {
    const rerolledAll = (await resolveWith([10]).resolve(d20Test())).rerollAll();
    expect(rerolledAll.rawD20).toBeGreaterThanOrEqual(1);
    expect(rerolledAll.rawD20).toBeLessThanOrEqual(20);
  });
});
