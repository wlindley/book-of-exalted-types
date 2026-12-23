import { describe, expect, it } from "vitest";
import {
  HighestDiePolicy,
  LowestDiePolicy,
  SINGLE_D20_POLICY,
  SingleDiePolicy,
} from "./selection-policy.js";

describe("SingleDiePolicy", () => {
  it("has dieCount of 1 and selects slot 0", () => {
    const policy = new SingleDiePolicy();
    expect(policy.dieCount).toBe(1);
    expect(policy.selectSlot([14])).toBe(0);
    expect(SINGLE_D20_POLICY.selectSlot([7])).toBe(0);
  });

  it("rejects empty values", () => {
    expect(() => SINGLE_D20_POLICY.selectSlot([])).toThrow(RangeError);
  });

  it("rejects more than one value", () => {
    expect(() => SINGLE_D20_POLICY.selectSlot([4, 9])).toThrow(RangeError);
  });
});

describe("HighestDiePolicy", () => {
  it("selects the highest value across two dice", () => {
    const policy = new HighestDiePolicy(2);
    expect(policy.dieCount).toBe(2);
    expect(policy.selectSlot([4, 17])).toBe(1);
    expect(policy.selectSlot([17, 4])).toBe(0);
  });

  it("selects the highest value across three or more dice", () => {
    const policy = new HighestDiePolicy(3);
    expect(policy.selectSlot([5, 19, 12])).toBe(1);
  });

  it("breaks ties by selecting the first highest slot", () => {
    const policy = new HighestDiePolicy(3);
    expect(policy.selectSlot([8, 15, 15])).toBe(1);
  });

  it("rejects dieCount less than 2", () => {
    expect(() => new HighestDiePolicy(1)).toThrow(RangeError);
  });

  it("rejects non-integer dieCount", () => {
    expect(() => new HighestDiePolicy(2.5)).toThrow(RangeError);
  });

  it("rejects mismatched value counts", () => {
    const policy = new HighestDiePolicy(2);
    expect(() => policy.selectSlot([10])).toThrow(RangeError);
  });
});

describe("LowestDiePolicy", () => {
  it("selects the lowest value across two dice", () => {
    const policy = new LowestDiePolicy(2);
    expect(policy.dieCount).toBe(2);
    expect(policy.selectSlot([17, 4])).toBe(1);
    expect(policy.selectSlot([4, 17])).toBe(0);
  });

  it("selects the lowest value across three or more dice", () => {
    const policy = new LowestDiePolicy(3);
    expect(policy.selectSlot([14, 3, 9])).toBe(1);
  });

  it("breaks ties by selecting the first lowest slot", () => {
    const policy = new LowestDiePolicy(3);
    expect(policy.selectSlot([12, 5, 5])).toBe(1);
  });

  it("rejects dieCount less than 2", () => {
    expect(() => new LowestDiePolicy(1)).toThrow(RangeError);
  });

  it("rejects non-integer dieCount", () => {
    expect(() => new LowestDiePolicy(NaN)).toThrow(RangeError);
  });

  it("rejects mismatched value counts", () => {
    const policy = new LowestDiePolicy(3);
    expect(() => policy.selectSlot([10, 12])).toThrow(RangeError);
  });
});
