import { describe, expect, it } from "vitest";
import type { RandomGenerator } from "../dice/index.js";
import {
  D20TestResolver,
  ReplacedD20Step,
  RerollFacesRule,
  d20Test,
  type D20SelectionPolicy,
} from "./index.js";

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

describe("d20-test floor and fixed d20 end-to-end", () => {
  it("applies the highest floor while keeping raw natural 1 distinct", async () => {
    const test = d20Test()
      .plus(4)
      .withFloor(10)
      .withFloor(12, "Mastery")
      .withFloor(8, "Minor");
    expect(test.floors).toHaveLength(3);
    expect(test.floor).toEqual({ minValue: 12, source: "Mastery" });

    const result = await new D20TestResolver(sequenceRng([1])).resolve(test);
    expect(result.rawD20).toBe(1);
    expect(result.isNatural1).toBe(true);
    expect(result.effectiveD20).toBe(12);
    expect(result.isFloorApplied).toBe(true);
    expect(result.total).toBe(16);
  });

  it("leaves effectiveD20 unchanged when roll meets or exceeds floor", async () => {
    const result = await new D20TestResolver(sequenceRng([15])).resolve(
      d20Test().withFloor(10, "Reliable Talent"),
    );
    expect(result.effectiveD20).toBe(15);
    expect(result.isFloorApplied).toBe(false);
  });

  it("rejects floor below 1", () => {
    expect(() => d20Test().withFloor(0)).toThrow(RangeError);
  });

  it("rejects floor above 20", () => {
    expect(() => d20Test().withFloor(21)).toThrow(RangeError);
  });

  it("bypasses RNG, custom policy, and reroll rules when fixedD20 is set", async () => {
    const custom: D20SelectionPolicy = { dieCount: 2, selectSlot: () => 0 };
    const test = d20Test()
      .withSelectionPolicy(custom)
      .withRerollRule(new RerollFacesRule([1]))
      .withFixedD20(1, "Portent")
      .plus(3);
    expect(test.fixedD20).toEqual({ value: 1, source: "Portent" });
    expect(d20Test().withFixedD20(12).fixedD20).toEqual({ value: 12 });

    const result = await new D20TestResolver(sequenceRng([])).resolve(test);
    expect(result.slots).toHaveLength(1);
    expect(result.slots[0]?.wasReplaced).toBe(true);
    expect(result.slots[0]?.wasRerolled).toBe(false);
    expect(result.slots[0]?.steps[0]).toBeInstanceOf(ReplacedD20Step);
    expect(result.slots[0]?.steps[0]?.source).toBe("Portent");
    expect(result.rawD20).toBe(1);
    expect(result.total).toBe(4);
  });

  it("rejects fixed d20 below 1", () => {
    expect(() => d20Test().withFixedD20(0)).toThrow(RangeError);
  });

  it("rejects fixed d20 above 20", () => {
    expect(() => d20Test().withFixedD20(21)).toThrow(RangeError);
  });
});
