import { describe, expect, it } from "vitest";
import { INDEFINITE_DURATION, IndefiniteDuration, TimeDuration } from "../duration/index.js";
import { Condition, Conditions, conditions } from "./index.js";

describe("Conditions time durations", () => {
  it("defaults omitted duration to the shared INDEFINITE_DURATION singleton", () => {
    const duration = conditions().withCondition(Condition.PRONE).entries[0]!.duration;
    expect(duration).toBe(INDEFINITE_DURATION);
    expect(duration).toBeInstanceOf(IndefiniteDuration);
  });

  it("accepts TimeDurationSpec directly in withCondition", () => {
    const state = conditions().withCondition(Condition.POISONED, { source: "Trap", duration: { minutes: 1 } });
    expect(state.entries[0]!.duration).toEqual(new TimeDuration(60));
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
