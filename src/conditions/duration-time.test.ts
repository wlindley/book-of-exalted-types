import { describe, expect, it } from "vitest";
import { INDEFINITE_DURATION, IndefiniteDuration, TimeDuration } from "../duration/index.js";
import { Condition, Conditions, conditions } from "./index.js";

describe("IndefiniteDuration and TimeDuration", () => {
  it("defaults omitted duration to the shared INDEFINITE_DURATION singleton", () => {
    const duration = conditions().withCondition(Condition.PRONE).entries[0]!.duration;
    expect(duration).toBe(INDEFINITE_DURATION);
    expect(duration).toBeInstanceOf(IndefiniteDuration);
  });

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

  it("accepts TimeDurationSpec directly in withCondition", () => {
    const state = conditions().withCondition(Condition.POISONED, { source: "Trap", duration: { minutes: 1 } });
    expect(state.entries[0]!.duration).toEqual(new TimeDuration(60));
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

  it("retains distinct entries when the same condition has different durations", () => {
    const state = conditions()
      .withCondition(Condition.POISONED, { duration: { rounds: 2 } })
      .withCondition(Condition.POISONED, { duration: { minutes: 1 } });
    expect(state.entries).toHaveLength(2);
  });

  it("deduplicates identical entries with equal TimeDuration", () => {
    const state = conditions().withCondition(Condition.POISONED, { duration: { minutes: 1 } });
    expect(state.withCondition(Condition.POISONED, { duration: { rounds: 10 } })).toBe(state);
  });

  it("decrements TimeDuration remainingSeconds on partial advanceTime", () => {
    const state = conditions().withCondition(Condition.POISONED, { duration: { rounds: 2 } });
    expect(state.advanceTime({ rounds: 1 }).entries[0]!.duration).toEqual(new TimeDuration(6));
  });

  it("expires TimeDuration when advanceTime reaches 0 remainingSeconds", () => {
    const state = conditions().withCondition(Condition.POISONED, { duration: { rounds: 1 } });
    expect(state.advanceTime({ rounds: 1 }).has(Condition.POISONED)).toBe(false);
  });

  it("expires TimeDuration when advanceTime exceeds remainingSeconds", () => {
    const state = conditions().withCondition(Condition.POISONED, { duration: { rounds: 1 } });
    expect(state.advanceTime({ minutes: 1 }).has(Condition.POISONED)).toBe(false);
  });

  it("returns the same frozen instance when advanceTime receives 0 elapsed time", () => {
    const timed = conditions().withCondition(Condition.POISONED, { duration: { minutes: 1 } });
    expect(timed.advanceTime({})).toBe(timed);
  });

  it("returns the same frozen instance when advanceTime runs on indefinite-only entries", () => {
    const indefinite = conditions().withCondition(Condition.PRONE);
    expect(indefinite.advanceTime({ minutes: 5 })).toBe(indefinite);
  });

  it("leaves indefinite Prone intact when timed Unconscious expires", () => {
    const awake = conditions().withCondition(Condition.UNCONSCIOUS, { duration: { rounds: 1 } }).advanceTime({ rounds: 1 });
    expect(awake.has(Condition.UNCONSCIOUS)).toBe(false);
    expect(awake.has(Condition.PRONE)).toBe(true);
    expect(awake.entries[0]!.duration).toBe(INDEFINITE_DURATION);
  });

  it("ticks suppressed timed entries before they expire", () => {
    const state = conditions().withCondition(Condition.POISONED, { duration: { rounds: 2 } }).withCondition(Condition.PETRIFIED);
    expect(state.advanceTime({ rounds: 1 }).entries[0]!.duration).toEqual(new TimeDuration(6));
  });

  it("expires suppressed timed entries once remainingSeconds reaches 0", () => {
    const state = conditions().withCondition(Condition.POISONED, { duration: { rounds: 1 } }).withCondition(Condition.PETRIFIED);
    expect(state.advanceTime({ rounds: 1 }).withoutCondition(Condition.PETRIFIED).has(Condition.POISONED)).toBe(false);
  });

  it("round-trips TimeDuration and IndefiniteDuration through JSON and Conditions constructor", () => {
    const original = conditions()
      .withCondition(Condition.POISONED, { source: "Trap", duration: { minutes: 1 } })
      .withCondition(Condition.PRONE);
    const restored = new Conditions(JSON.parse(JSON.stringify(original)));
    expect(restored).toEqual(original);
    expect(restored.entries[0]!.duration).toBeInstanceOf(TimeDuration);
    expect(restored.entries[1]!.duration).toBe(INDEFINITE_DURATION);
  });
});
