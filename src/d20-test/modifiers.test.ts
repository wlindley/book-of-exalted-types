import { describe, expect, it } from "vitest";
import { D4, D8 } from "../dice/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  AppliedDiceModifier,
  AppliedFlatModifier,
  D20TestResolver,
  d20Test,
} from "./index.js";

describe("d20-test modifiers end-to-end", () => {
  it("applies pre-roll labeled flat and dice modifiers in SRD order", async () => {
    const base = d20Test();
    const test = base
      .plus(5, "Strength")
      .minus(2, "Exhaustion")
      .plus(1, D4, "Bless")
      .minus(2, D8, "Bane");
    const baseResult = await new D20TestResolver(sequenceRng([10])).resolve(base);
    const result = await new D20TestResolver(sequenceRng([14, 3, 2, 5])).resolve(test);

    expect(baseResult.modifiers).toEqual([]);
    expect(baseResult.modifierTotal).toBe(0);
    expect(result.modifiers).toHaveLength(4);
    expect(result.modifiers[0]).toBeInstanceOf(AppliedFlatModifier);
    expect(result.modifiers[0]?.source).toBe("Strength");
    expect(result.modifiers[0]?.total).toBe(5);
    expect(result.modifiers[1]?.total).toBe(-2);
    expect(result.modifiers[2]).toBeInstanceOf(AppliedDiceModifier);
    expect(result.modifiers[2]?.total).toBe(3);
    expect(result.modifiers[3]?.total).toBe(-7);
    expect(result.modifierTotal).toBe(-1);
    expect(result.total).toBe(13);
  });

  it("supports unlabeled pre-roll flat and dice modifiers", async () => {
    const test = d20Test().plus(3).plus(1, D4);
    const result = await new D20TestResolver(sequenceRng([10, 2])).resolve(test);
    expect(result.modifiers[0]?.source).toBeUndefined();
    expect(result.modifiers[1]?.source).toBeUndefined();
    expect(result.total).toBe(15);
  });

  it("treats pre-roll plus(0) as a no-op", () => {
    const base = d20Test().plus(2);
    expect(base.plus(0, "Ignored")).toBe(base);
  });

  it("treats pre-roll minus(0) as a no-op", () => {
    const base = d20Test().plus(2);
    expect(base.minus(0, "Ignored")).toBe(base);
  });

  it("treats pre-roll plus(0, die) as a no-op", () => {
    const base = d20Test().plus(2);
    expect(base.plus(0, D4, "Ignored")).toBe(base);
  });

  it("treats pre-roll minus(0, die) as a no-op", () => {
    const base = d20Test().plus(2);
    expect(base.minus(0, D4, "Ignored")).toBe(base);
  });

  it("rejects negative dice counts in pre-roll plus", () => {
    expect(() => d20Test().plus(-1, D4)).toThrow(RangeError);
  });

  it("rejects negative dice counts in pre-roll minus", () => {
    expect(() => d20Test().minus(-1, D4)).toThrow(RangeError);
  });

  it("rejects non-integer flat modifier in pre-roll plus", () => {
    expect(() => d20Test().plus(1.5)).toThrow(RangeError);
  });

  it("rejects non-integer flat modifier in pre-roll minus", () => {
    expect(() => d20Test().minus(NaN)).toThrow(RangeError);
  });

  it("adds and subtracts post-roll flat and dice modifiers immutably", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test().plus(2));
    const updated = base
      .plus(3, "Aura")
      .minus(1, "Penalty")
      .plus(1, D8, { rng: sequenceRng([6]), source: "Bardic Inspiration" })
      .minus(1, D4, { rng: sequenceRng([2]), source: "Cutting Words" });
    expect(base.total).toBe(12);
    expect(updated.total).toBe(18);
  });

  it("accepts a source string shorthand for post-roll plus dice", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    const updated = base.plus(1, D4, "Guidance");
    expect(updated.modifiers[0]?.source).toBe("Guidance");
  });

  it("accepts a source string shorthand for post-roll minus dice", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    const updated = base.minus(1, D4, "Bane");
    expect(updated.modifiers[0]?.source).toBe("Bane");
  });

  it("treats post-roll plus(0) as a no-op", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test().plus(2));
    expect(base.plus(0)).toBe(base);
  });

  it("treats post-roll minus(0) as a no-op", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test().plus(2));
    expect(base.minus(0)).toBe(base);
  });

  it("treats post-roll plus(0, die) as a no-op", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test().plus(2));
    expect(base.plus(0, D8)).toBe(base);
  });

  it("treats post-roll minus(0, die) as a no-op", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test().plus(2));
    expect(base.minus(0, D8)).toBe(base);
  });

  it("defaults rng to SystemRandom for post-roll dice modifiers", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    const withDie = base.plus(1, D4);
    expect(withDie.total).toBeGreaterThanOrEqual(11);
    expect(withDie.total).toBeLessThanOrEqual(14);
  });

  it("rejects negative dice count in post-roll plus", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    expect(() => base.plus(-1, D4)).toThrow(RangeError);
  });

  it("rejects negative dice count in post-roll minus", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    expect(() => base.minus(-1, D4)).toThrow(RangeError);
  });

  it("rejects non-integer flat modifier in post-roll plus", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    expect(() => base.plus(1.5)).toThrow(RangeError);
  });

  it("rejects non-integer flat modifier in post-roll minus", async () => {
    const base = await new D20TestResolver(sequenceRng([10])).resolve(d20Test());
    expect(() => base.minus(Number.NaN)).toThrow(RangeError);
  });
});
