import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20TestResolver,
  RerollD20Step,
  RerollFacesRule,
  d20Test,
} from "./index.js";

describe("d20-test automatic and post-roll rerolls end-to-end", () => {
  it("automatically rerolls a forced 1 with RerollFacesRule", async () => {
    const rule = new RerollFacesRule([1], { source: "Halfling Luck" });
    const test = d20Test().withRerollRule(rule);
    expect(test.rerollRules).toEqual([rule]);

    const result = await new D20TestResolver(sequenceRng([1, 15])).resolve(test);
    expect(result.slots[0]?.initialValue).toBe(1);
    expect(result.slots[0]?.value).toBe(15);
    expect(result.slots[0]?.wasRerolled).toBe(true);
    expect(result.slots[0]?.steps[1]).toBeInstanceOf(RerollD20Step);
    expect(result.slots[0]?.steps[1]?.source).toBe("Halfling Luck");
    expect(result.total).toBe(15);
  });

  it("caps default RerollFacesRule to one die when multiple slots match", async () => {
    const test = d20Test()
      .withAdvantage("Help")
      .withRerollRule(new RerollFacesRule([1], { source: "Halfling Luck" }));
    const result = await new D20TestResolver(sequenceRng([1, 1, 16])).resolve(test);
    expect(result.slots[0]?.value).toBe(16);
    expect(result.slots[1]?.value).toBe(1);
    expect(result.rawD20).toBe(16);
  });

  it("prioritizes the selected slot when multiple slots match RerollFacesRule", async () => {
    const rule = new RerollFacesRule([1, 1, 2]);
    expect(rule.faces).toEqual([1, 2]);
    const test = d20Test().withDisadvantage("Prone").withRerollRule(rule);
    const result = await new D20TestResolver(sequenceRng([2, 1, 14])).resolve(test);
    expect(result.slots[0]?.value).toBe(2);
    expect(result.slots[1]?.initialValue).toBe(1);
    expect(result.slots[1]?.value).toBe(14);
    expect(result.rawD20).toBe(2);
  });

  it("rerolls multiple matching slots when maxRerolls > 1", async () => {
    const multi = d20Test()
      .withAdvantage(3)
      .withRerollRule(new RerollFacesRule([1, 2], { maxRerolls: 2 }));
    const rerolled = await new D20TestResolver(sequenceRng([2, 1, 14, 18, 17])).resolve(multi);
    expect(rerolled.slots[0]?.value).toBe(18);
    expect(rerolled.slots[1]?.value).toBe(17);
    expect(rerolled.rawD20).toBe(18);
  });

  it("skips rerolling when no slot matches RerollFacesRule", async () => {
    const test = d20Test().withAdvantage().withRerollRule(new RerollFacesRule([1]));
    const result = await new D20TestResolver(sequenceRng([7, 14])).resolve(test);
    expect(result.rawD20).toBe(14);
  });

  it("deduplicates slot indices returned by a custom reroll rule", async () => {
    const duplicateRule = { selectSlotsToReroll: () => [0, 0] };
    const result = await new D20TestResolver(sequenceRng([3, 16])).resolve(
      d20Test().withRerollRule(duplicateRule),
    );
    expect(result.slots[0]?.steps).toHaveLength(2);
    expect(result.rawD20).toBe(16);
  });

  it("rejects RerollFacesRule with empty faces", () => {
    expect(() => new RerollFacesRule([])).toThrow(RangeError);
  });

  it("rejects RerollFacesRule with face below 1", () => {
    expect(() => new RerollFacesRule([0])).toThrow(RangeError);
  });

  it("rejects RerollFacesRule with face above 20", () => {
    expect(() => new RerollFacesRule([21])).toThrow(RangeError);
  });

  it("rejects RerollFacesRule with maxRerolls < 1", () => {
    expect(() => new RerollFacesRule([1], { maxRerolls: 0 })).toThrow(RangeError);
  });

  it("rejects custom reroll rule returning an out-of-range slot index", async () => {
    const badRule = { selectSlotsToReroll: () => [9] };
    await expect(
      new D20TestResolver(sequenceRng([10])).resolve(d20Test().withRerollRule(badRule)),
    ).rejects.toThrow(RangeError);
  });

  it("rerolls a single die slot post-roll and recomputes selection", async () => {
    const base = await new D20TestResolver(sequenceRng([3, 14])).resolve(
      d20Test().withAdvantage("Help"),
    );
    const rerolled = base.rerollDie(0, { rng: sequenceRng([19]), source: "Heroic" });
    expect(rerolled.selectedSlotIndex).toBe(0);
    expect(rerolled.rawD20).toBe(19);
  });

  it("replaces a single die slot post-roll and recomputes selection", async () => {
    const base = await new D20TestResolver(sequenceRng([19, 14])).resolve(
      d20Test().withAdvantage("Help"),
    );
    const replaced = base.replaceDie(0, 2, "Portent");
    expect(replaced.selectedSlotIndex).toBe(1);
    expect(replaced.rawD20).toBe(14);
  });

  it("rerolls all die slots post-roll while preserving history", async () => {
    const base = await new D20TestResolver(sequenceRng([3, 14])).resolve(
      d20Test().withAdvantage("Help"),
    );
    const all = base.rerollAll({ rng: sequenceRng([8, 12]), source: "Indomitable" });
    expect(all.slots[0]?.initialValue).toBe(3);
    expect(all.slots[0]?.value).toBe(8);
    expect(all.slots[1]?.value).toBe(12);
    expect(all.rawD20).toBe(12);
  });

  it("rejects out-of-range slotIndex in rerollDie", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    expect(() => base.rerollDie(1)).toThrow(RangeError);
  });

  it("rejects negative slotIndex in replaceDie", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    expect(() => base.replaceDie(-1, 10)).toThrow(RangeError);
  });

  it("rejects out-of-range face in replaceDie", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    expect(() => base.replaceDie(0, 21)).toThrow(RangeError);
  });

  it("defaults rng to SystemRandom for post-roll rerollDie", async () => {
    const single = (await new D20TestResolver(sequenceRng([10])).resolve(d20Test())).rerollDie(0);
    expect(single.rawD20).toBeGreaterThanOrEqual(1);
    expect(single.rawD20).toBeLessThanOrEqual(20);
  });

  it("defaults rng to SystemRandom for post-roll rerollAll", async () => {
    const all = (await new D20TestResolver(sequenceRng([10])).resolve(d20Test())).rerollAll();
    expect(all.rawD20).toBeGreaterThanOrEqual(1);
    expect(all.rawD20).toBeLessThanOrEqual(20);
  });

  it("serializes RerollFacesRule cleanly to JSON", () => {
    const rule = new RerollFacesRule([1, 2], { maxRerolls: 2, source: "Halfling Luck" });

    expect(JSON.parse(JSON.stringify(rule))).toEqual({
      kind: "reroll-faces",
      faces: [1, 2],
      maxRerolls: 2,
      source: "Halfling Luck",
    });
  });

  it("does not consume RNG when a reroll rule returns an out-of-range slot index", async () => {
    let calls = 0;
    const countingRng = {
      nextInt: () => {
        calls += 1;
        return 10;
      },
    };
    const badRule = { selectSlotsToReroll: () => [0, 99] };
    await expect(
      new D20TestResolver(countingRng).resolve(d20Test().withRerollRule(badRule)),
    ).rejects.toThrow(RangeError);
    expect(calls).toBe(1);
  });

  it("rejects empty values in RerollFacesRule.selectSlotsToReroll", () => {
    expect(() => new RerollFacesRule([1]).selectSlotsToReroll([], 0)).toThrow(RangeError);
  });

  it("rejects out-of-range selectedSlotIndex in RerollFacesRule.selectSlotsToReroll", () => {
    expect(() => new RerollFacesRule([1]).selectSlotsToReroll([1], 2)).toThrow(RangeError);
  });

  it("accepts a source string shorthand in rerollDie", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    const rerolled = base.rerollDie(0, "Heroic Inspiration");
    expect(rerolled.slots[0]?.steps[1]?.source).toBe("Heroic Inspiration");
  });

  it("accepts a source string shorthand in rerollAll", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    const rerolled = base.rerollAll("Indomitable");
    expect(rerolled.slots[0]?.steps[1]?.source).toBe("Indomitable");
  });
});
