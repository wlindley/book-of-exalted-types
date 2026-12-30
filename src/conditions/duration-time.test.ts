import { describe, expect, it } from "vitest";
import {
  Condition,
  Conditions,
  INDEFINITE_DURATION,
  IndefiniteDuration,
  TimeDuration,
  conditions,
} from "./index.js";

describe("IndefiniteDuration and TimeDuration", () => {
  it("defaults omitted duration to the shared INDEFINITE_DURATION singleton", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.entries[0]!.duration).toBe(INDEFINITE_DURATION);
    expect(state.entries[0]!.duration).toBeInstanceOf(IndefiniteDuration);
    expect(state.entries[0]!.duration.kind).toBe("indefinite");
  });

  it("normalizes TimeDurationSpec units into remainingSeconds", () => {
    expect(TimeDuration.from({ rounds: 2 }).remainingSeconds).toBe(12);
    expect(TimeDuration.from({ minutes: 1 }).remainingSeconds).toBe(60);
    expect(TimeDuration.from({ hours: 1 }).remainingSeconds).toBe(3600);
    expect(TimeDuration.from({ days: 1 }).remainingSeconds).toBe(86400);
    expect(TimeDuration.from({ minutes: 1, seconds: 30 }).remainingSeconds).toBe(90);
  });

  it("accepts TimeDurationSpec directly in withCondition", () => {
    const state = conditions().withCondition(Condition.POISONED, { source: "Trap", duration: { minutes: 1 } });
    expect(state.entries[0]!.duration).toEqual(new TimeDuration(60));
  });

  it("rejects zero or negative TimeDuration values", () => {
    expect(() => new TimeDuration(0)).toThrow(RangeError);
    expect(() => TimeDuration.from({ seconds: 0 })).toThrow(RangeError);
    expect(() => TimeDuration.from({ minutes: -1 })).toThrow(RangeError);
  });

  it("rejects TimeDurationSpec that overflows MAX_SAFE_INTEGER seconds", () => {
    expect(() => TimeDuration.from({ days: Number.MAX_SAFE_INTEGER })).toThrow(RangeError);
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

  it("ticks TimeDuration with advanceTime and expires at 0 remaining seconds", () => {
    const state = conditions().withCondition(Condition.POISONED, { duration: { rounds: 2 } });
    const afterOne = state.advanceTime({ rounds: 1 });
    expect(afterOne.entries[0]!.duration).toEqual(new TimeDuration(6));
    expect(afterOne.advanceTime({ rounds: 1 }).has(Condition.POISONED)).toBe(false);
  });

  it("returns the same frozen instance when advanceTime receives 0 or no timed entries exist", () => {
    const timed = conditions().withCondition(Condition.POISONED, { duration: { minutes: 1 } });
    expect(timed.advanceTime({ seconds: 0 })).toBe(timed);
    const indefinite = conditions().withCondition(Condition.PRONE);
    expect(indefinite.advanceTime({ minutes: 5 })).toBe(indefinite);
  });

  it("leaves indefinite Prone intact when timed Unconscious expires", () => {
    const state = conditions().withCondition(Condition.UNCONSCIOUS, { duration: { rounds: 1 } });
    const awake = state.advanceTime({ rounds: 1 });
    expect(awake.has(Condition.UNCONSCIOUS)).toBe(false);
    expect(awake.has(Condition.PRONE)).toBe(true);
    expect(awake.entries[0]!.duration).toBe(INDEFINITE_DURATION);
  });

  it("ticks and expires suppressed timed entries", () => {
    const state = conditions()
      .withCondition(Condition.POISONED, { duration: { rounds: 1 } })
      .withCondition(Condition.PETRIFIED);
    const after = state.advanceTime({ rounds: 1 });
    expect(after.entries).toHaveLength(1);
    expect(after.withoutCondition(Condition.PETRIFIED).has(Condition.POISONED)).toBe(false);
  });

  it("round-trips TimeDuration and IndefiniteDuration losslessly through JSON and Conditions constructor", () => {
    const original = conditions()
      .withCondition(Condition.POISONED, { source: "Trap", duration: { minutes: 1 } })
      .withCondition(Condition.PRONE);
    const restored = new Conditions(JSON.parse(JSON.stringify(original)));
    expect(restored).toEqual(original);
    expect(restored.entries[0]!.duration).toBeInstanceOf(TimeDuration);
    expect(restored.entries[1]!.duration).toBe(INDEFINITE_DURATION);
  });
});
