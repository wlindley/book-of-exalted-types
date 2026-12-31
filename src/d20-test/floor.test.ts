import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import { D20TestResolver, d20Test } from "./index.js";

describe("d20-test floor end-to-end", () => {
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

  it("leaves effectiveD20 unchanged when roll equals floor", async () => {
    const result = await new D20TestResolver(sequenceRng([10])).resolve(
      d20Test().withFloor(10, "Reliable Talent"),
    );
    expect(result.effectiveD20).toBe(10);
    expect(result.isFloorApplied).toBe(false);
  });

  it("leaves effectiveD20 unchanged when roll exceeds floor", async () => {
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
});
