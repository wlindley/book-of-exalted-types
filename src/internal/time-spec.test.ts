import { describe, expect, it } from "vitest";
import { freezeTimeSpec, resolveTimeSeconds } from "./time-spec.js";

describe("time-spec internal helpers", () => {
  it("resolves combined time units to total seconds", () => {
    expect(resolveTimeSeconds({ days: 1, hours: 1, minutes: 1, rounds: 1, seconds: 1 }, 1)).toBe(90067);
  });

  it("allows zero total seconds when minTotal is 0", () => {
    expect(resolveTimeSeconds({}, 0)).toBe(0);
  });

  it("rejects zero total seconds when minTotal is 1", () => {
    expect(() => resolveTimeSeconds({ seconds: 0 }, 1)).toThrow(RangeError);
  });

  it("rejects negative unit values", () => {
    expect(() => resolveTimeSeconds({ seconds: -1 }, 0)).toThrow(RangeError);
  });

  it("rejects non-integer unit values", () => {
    expect(() => resolveTimeSeconds({ minutes: 1.5 }, 1)).toThrow(RangeError);
  });

  it("rejects total seconds exceeding Number.MAX_SAFE_INTEGER", () => {
    expect(() => resolveTimeSeconds({ days: Number.MAX_SAFE_INTEGER }, 1)).toThrow(RangeError);
  });

  it("freezes the returned TimeDurationSpec", () => {
    const frozen = freezeTimeSpec({ rounds: 2 });
    expect(Object.isFrozen(frozen)).toBe(true);
  });

  it("normalizes -0 unit values to +0 in freezeTimeSpec", () => {
    const frozen = freezeTimeSpec({ seconds: -0 });
    expect(Object.is(frozen.seconds, 0)).toBe(true);
  });

  it("preserves non-zero unit values in freezeTimeSpec", () => {
    const frozen = freezeTimeSpec({ rounds: 2, minutes: 1 });
    expect(frozen).toEqual({ rounds: 2, minutes: 1 });
  });
});
