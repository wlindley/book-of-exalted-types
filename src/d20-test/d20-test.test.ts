import { describe, expect, it } from "vitest";
import type { RandomGenerator } from "../dice/index.js";
import {
  D20RollSlot,
  D20Test,
  D20TestResolver,
  D20TestResult,
  InitialD20Step,
  d20Test,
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

describe("d20-test core end-to-end", () => {
  it("resolves a basic 1d20 test through D20TestResolver", async () => {
    const test = d20Test();
    const result = await new D20TestResolver(sequenceRng([14])).resolve(test);
    expect(test).toBeInstanceOf(D20Test);
    expect(result).toBeInstanceOf(D20TestResult);
    expect(result.slots).toHaveLength(1);
    expect(result.slots[0]).toBeInstanceOf(D20RollSlot);
    expect(result.slots[0]?.steps[0]).toBeInstanceOf(InitialD20Step);
    expect(result.selectedSlotIndex).toBe(0);
    expect(result.selectedSlot.initialValue).toBe(14);
    expect(result.rawD20).toBe(14);
    expect(result.effectiveD20).toBe(14);
    expect(result.isNatural1).toBe(false);
    expect(result.isNatural20).toBe(false);
    expect(result.total).toBe(14);
    expect(result.context).toBeUndefined();
  });

  it("detects natural 1", async () => {
    const result = await new D20TestResolver(sequenceRng([1])).resolve(d20Test());
    expect(result.rawD20).toBe(1);
    expect(result.isNatural1).toBe(true);
    expect(result.isNatural20).toBe(false);
  });

  it("detects natural 20", async () => {
    const result = await new D20TestResolver(sequenceRng([20])).resolve(d20Test());
    expect(result.rawD20).toBe(20);
    expect(result.isNatural1).toBe(false);
    expect(result.isNatural20).toBe(true);
  });

  it("preserves typed context and updates it immutably via withContext", async () => {
    const base = d20Test({ actorId: "a1" });
    const updated = base.withContext({ actorId: "a2", tag: 2 });
    const resolver = new D20TestResolver(sequenceRng([9, 15]));
    const first = await resolver.resolve(base);
    const second = await resolver.resolve(updated);
    expect(first.context).toEqual({ actorId: "a1" });
    expect(second.context).toEqual({ actorId: "a2", tag: 2 });
  });

  it("supports per-call rng override", async () => {
    const resolver = new D20TestResolver();
    const result = await resolver.resolve(d20Test(), { rng: sequenceRng([13]) });
    expect(result.total).toBe(13);
  });

  it("defaults rng to SystemRandom", async () => {
    const result = await new D20TestResolver().resolve(d20Test());
    expect(result.rawD20).toBeGreaterThanOrEqual(1);
    expect(result.rawD20).toBeLessThanOrEqual(20);
  });
});
