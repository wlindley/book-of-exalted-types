import { describe, expect, it } from "vitest";
import type { RandomGenerator } from "../dice/index.js";
import {
  D20TestResolver,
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

describe("d20-test advantage, disadvantage, and custom selection end-to-end", () => {
  it("rolls two d20s and keeps the higher under advantage", async () => {
    const test = d20Test().withAdvantage("Help");
    expect(test.hasAdvantage).toBe(true);
    expect(test.hasDisadvantage).toBe(false);
    expect(test.advantageSources).toEqual([{ count: 2, source: "Help" }]);

    const first = await new D20TestResolver(sequenceRng([4, 17])).resolve(test);
    const second = await new D20TestResolver(sequenceRng([17, 4])).resolve(test);
    expect(first.selectedSlotIndex).toBe(1);
    expect(first.rawD20).toBe(17);
    expect(second.selectedSlotIndex).toBe(0);
    expect(second.rawD20).toBe(17);
  });

  it("rolls two d20s and keeps the lower under disadvantage", async () => {
    const test = d20Test().withDisadvantage("Prone");
    expect(test.hasAdvantage).toBe(false);
    expect(test.hasDisadvantage).toBe(true);
    expect(test.disadvantageSources).toEqual([{ count: 2, source: "Prone" }]);

    const first = await new D20TestResolver(sequenceRng([4, 17])).resolve(test);
    const second = await new D20TestResolver(sequenceRng([17, 4])).resolve(test);
    expect(first.selectedSlotIndex).toBe(0);
    expect(first.rawD20).toBe(4);
    expect(second.selectedSlotIndex).toBe(1);
    expect(second.rawD20).toBe(4);
  });

  it("rolls max die count across multiple advantage sources and breaks ties to first slot", async () => {
    const test = d20Test().withAdvantage().withAdvantage(3, "Elven Accuracy");
    expect(test.advantageSources).toEqual([
      { count: 2 },
      { count: 3, source: "Elven Accuracy" },
    ]);
    const result = await new D20TestResolver(sequenceRng([8, 15, 15])).resolve(test);
    expect(result.slots).toHaveLength(3);
    expect(result.selectedSlotIndex).toBe(1);
    expect(result.rawD20).toBe(15);
  });

  it("rolls max die count under disadvantage and keeps the lowest (ties to first slot)", async () => {
    const test = d20Test().withDisadvantage(3, "Curse").withDisadvantage("Prone");
    expect(test.hasDisadvantage).toBe(true);
    const result = await new D20TestResolver(sequenceRng([12, 5, 5])).resolve(test);
    expect(result.slots).toHaveLength(3);
    expect(result.selectedSlotIndex).toBe(1);
    expect(result.rawD20).toBe(5);
  });

  it("cancels advantage and disadvantage to 1d20 while retaining sources", async () => {
    const test = d20Test()
      .withAdvantage(3, "Elven Accuracy")
      .withAdvantage("Help")
      .withDisadvantage("Prone");
    expect(test.hasAdvantage).toBe(false);
    expect(test.hasDisadvantage).toBe(false);
    expect(test.advantageSources).toHaveLength(2);
    expect(test.disadvantageSources).toHaveLength(1);

    const result = await new D20TestResolver(sequenceRng([11])).resolve(test);
    expect(result.slots).toHaveLength(1);
    expect(result.rawD20).toBe(11);
  });

  it("rejects advantage count below 2", () => {
    expect(() => d20Test().withAdvantage(1)).toThrow(RangeError);
  });

  it("rejects disadvantage count below 2", () => {
    expect(() => d20Test().withDisadvantage(1)).toThrow(RangeError);
  });

  it("lets a custom selection policy override advantage and disadvantage", async () => {
    let seenValues: readonly number[] | undefined;
    const policy: D20SelectionPolicy = {
      dieCount: 2,
      selectSlot(values) {
        seenValues = values;
        return 1;
      },
    };
    const test = d20Test().withAdvantage("Help").withSelectionPolicy(policy);
    expect(test.customSelectionPolicy).toBe(policy);
    const result = await new D20TestResolver(sequenceRng([8, 2])).resolve(test);
    expect(result.selectedSlotIndex).toBe(1);
    expect(seenValues).toEqual([8, 2]);
    expect(result.rawD20).toBe(2);
  });

  it("rejects custom selection policies with dieCount < 1", () => {
    const bad: D20SelectionPolicy = { dieCount: 0, selectSlot: () => 0 };
    expect(() => d20Test().withSelectionPolicy(bad)).toThrow(RangeError);
  });

  it("rejects custom selection policy returning an out-of-range slot index", async () => {
    const bad: D20SelectionPolicy = { dieCount: 1, selectSlot: () => 5 };
    const result = await new D20TestResolver(sequenceRng([10])).resolve(
      d20Test().withSelectionPolicy(bad),
    );
    expect(() => result.selectedSlotIndex).toThrow(RangeError);
  });
});
