import { describe, expect, it } from "vitest";
import { INDEFINITE_DURATION, TimeDuration } from "./index.js";

describe("IndefiniteDuration and TimeDuration", () => {
  it("normalizes TimeDurationSpec units into remainingSeconds", () => {
    expect(TimeDuration.from({ rounds: 2 }).remainingSeconds).toBe(12);
    expect(TimeDuration.from({ minutes: 1 }).remainingSeconds).toBe(60);
    expect(TimeDuration.from({ hours: 1 }).remainingSeconds).toBe(3600);
    expect(TimeDuration.from({ days: 1 }).remainingSeconds).toBe(86400);
    expect(TimeDuration.from({ minutes: 1, seconds: 30 }).remainingSeconds).toBe(90);
  });

  it("accepts TimeDurationSpec directly in TimeDuration constructor", () => {
    expect(new TimeDuration({ minutes: 1, seconds: 30 }).remainingSeconds).toBe(90);
  });

  it("rejects zero remainingSeconds in TimeDuration constructor", () => { expect(() => new TimeDuration(0)).toThrow(RangeError); });
  it("rejects zero total seconds in TimeDuration.from", () => { expect(() => TimeDuration.from({ seconds: 0 })).toThrow(RangeError); });
  it("rejects empty TimeDurationSpec in TimeDuration.from", () => { expect(() => TimeDuration.from({})).toThrow(RangeError); });
  it("rejects negative unit values in TimeDuration.from", () => { expect(() => TimeDuration.from({ minutes: -1 })).toThrow(RangeError); });
  it("rejects TimeDurationSpec that overflows MAX_SAFE_INTEGER seconds", () => {
    expect(() => TimeDuration.from({ days: Number.MAX_SAFE_INTEGER })).toThrow(RangeError);
  });
  it("rejects negative seconds in TimeDuration.advanceTime", () => { expect(() => new TimeDuration(10).advanceTime(-5)).toThrow(RangeError); });
  it("rejects negative seconds in IndefiniteDuration.advanceTime", () => { expect(() => INDEFINITE_DURATION.advanceTime(-5)).toThrow(RangeError); });

  it("returns the same frozen TimeDuration when advanceTime receives 0", () => {
    const duration = new TimeDuration(10);
    expect(duration.advanceTime(0)).toBe(duration);
  });
});
