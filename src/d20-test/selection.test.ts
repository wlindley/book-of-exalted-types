import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20TestResolver,
  HighestDiePolicy,
  LowestDiePolicy,
  SingleDiePolicy,
  d20Test,
  type D20SelectionPolicy,
} from "./index.js";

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
    await expect(
      new D20TestResolver(sequenceRng([10])).resolve(d20Test().withSelectionPolicy(bad)),
    ).rejects.toThrow(RangeError);
  });

  it("evaluates selectionPolicy once per effectiveD20 or isFloorApplied read", async () => {
    let calls = 0;
    const policy: D20SelectionPolicy = {
      dieCount: 2,
      selectSlot() {
        calls += 1;
        return 0;
      },
    };
    const result = await new D20TestResolver(sequenceRng([4, 15])).resolve(
      d20Test().withSelectionPolicy(policy).withFloor(10),
    );
    calls = 0;
    expect(result.effectiveD20).toBe(10);
    expect(calls).toBe(1);
    expect(result.isFloorApplied).toBe(true);
    expect(calls).toBe(2);
  });

  it("serializes advantage selectionPolicy with kind highest", async () => {
    const advantage = await new D20TestResolver(sequenceRng([4, 17])).resolve(
      d20Test().withAdvantage("Help"),
    );

    expect(JSON.parse(JSON.stringify(advantage)).selectionPolicy).toEqual({
      kind: "highest",
      dieCount: 2,
    });
  });

  it("serializes disadvantage selectionPolicy with kind lowest", async () => {
    const disadvantage = await new D20TestResolver(sequenceRng([17, 4])).resolve(
      d20Test().withDisadvantage("Prone"),
    );

    expect(JSON.parse(JSON.stringify(disadvantage)).selectionPolicy).toEqual({
      kind: "lowest",
      dieCount: 2,
    });
  });

  it("constructs a frozen SingleDiePolicy directly", () => {
    const single = new SingleDiePolicy();

    expect(Object.isFrozen(single)).toBe(true);
    expect(single.kind).toBe("single");
    expect(single.dieCount).toBe(1);
    expect(single.selectSlot([14])).toBe(0);
  });

  it("constructs a frozen HighestDiePolicy directly", () => {
    const highest = new HighestDiePolicy(3);

    expect(Object.isFrozen(highest)).toBe(true);
    expect(highest.kind).toBe("highest");
    expect(highest.dieCount).toBe(3);
    expect(highest.selectSlot([5, 19, 12])).toBe(1);
  });

  it("constructs a frozen LowestDiePolicy directly", () => {
    const lowest = new LowestDiePolicy(2);

    expect(Object.isFrozen(lowest)).toBe(true);
    expect(lowest.kind).toBe("lowest");
    expect(lowest.dieCount).toBe(2);
    expect(lowest.selectSlot([17, 4])).toBe(1);
  });

  it.each([0, -1, 1.5, Number.NaN])(
    "rejects invalid dieCount %s on HighestDiePolicy construction",
    (badCount) => {
      expect(() => new HighestDiePolicy(badCount)).toThrow(RangeError);
    },
  );

  it.each([0, -1, 1.5, Number.NaN])(
    "rejects invalid dieCount %s on LowestDiePolicy construction",
    (badCount) => {
      expect(() => new LowestDiePolicy(badCount)).toThrow(RangeError);
    },
  );

  it("rejects empty values array in SingleDiePolicy.selectSlot", () => {
    expect(() => new SingleDiePolicy().selectSlot([])).toThrow(RangeError);
  });

  it("rejects non-array values in SingleDiePolicy.selectSlot", () => {
    expect(() => new SingleDiePolicy().selectSlot(null as never)).toThrow(TypeError);
  });

  it("rejects empty values array in HighestDiePolicy.selectSlot", () => {
    expect(() => new HighestDiePolicy(2).selectSlot([])).toThrow(RangeError);
  });

  it("rejects non-array values in HighestDiePolicy.selectSlot", () => {
    expect(() => new HighestDiePolicy(2).selectSlot(null as never)).toThrow(TypeError);
  });

  it("rejects empty values array in LowestDiePolicy.selectSlot", () => {
    expect(() => new LowestDiePolicy(2).selectSlot([])).toThrow(RangeError);
  });

  it("rejects non-array values in LowestDiePolicy.selectSlot", () => {
    expect(() => new LowestDiePolicy(2).selectSlot(null as never)).toThrow(TypeError);
  });
});
