import { describe, expect, it } from "vitest";
import { Condition, Conditions, MAX_EXHAUSTION, STANDARD_CONDITIONS, conditions } from "./index.js";

describe("Exhaustion and derived condition queries", () => {
  it("defaults exhaustion to 0 with non-negative-zero penalties", () => {
    const empty = conditions();
    expect(MAX_EXHAUSTION).toBe(6);
    expect(empty.exhaustion).toBe(0);
    expect(empty.has(Condition.EXHAUSTION)).toBe(false);
    expect(Object.is(empty.exhaustionPenalty, 0)).toBe(true);
    expect(empty.speedReduction).toBe(0);
    expect(empty.isDeadFromExhaustion).toBe(false);
  });

  it("sets exhaustion level with withExhaustion", () => {
    const state = conditions().withExhaustion(3);
    expect(state.exhaustion).toBe(3);
    expect(state.has(Condition.EXHAUSTION)).toBe(true);
    expect(state.effectiveConditions).toContain(Condition.EXHAUSTION);
  });

  it("computes SRD 5.2.1 D20 penalty and speed reduction from exhaustion level", () => {
    const state = conditions().withExhaustion(3);
    expect(state.exhaustionPenalty).toBe(-6);
    expect(state.speedReduction).toBe(15);
    expect(state.effectiveSpeed(30)).toBe(15);
  });

  it("normalizes -0 inputs to +0 for exhaustion and effectiveSpeed", () => {
    expect(Object.is(new Conditions({ exhaustion: -0 }).exhaustion, 0)).toBe(true);
    expect(Object.is(conditions().withExhaustion(-0).exhaustion, 0)).toBe(true);
    expect(Object.is(conditions().effectiveSpeed(-0), 0)).toBe(true);
  });

  it("marks exhaustion level 6 as lethal", () => {
    const lethal = conditions().withExhaustion(6);
    expect(lethal.isDeadFromExhaustion).toBe(true);
    expect(lethal.exhaustionPenalty).toBe(-12);
    expect(lethal.effectiveSpeed(30)).toBe(0);
  });

  it("defaults increaseExhaustionBy to 1", () => {
    expect(conditions().increaseExhaustionBy().exhaustion).toBe(1);
  });

  it("clamps increaseExhaustionBy to MAX_EXHAUSTION and returns the same instance at cap", () => {
    const capped = conditions().increaseExhaustionBy(10);
    expect(capped.exhaustion).toBe(6);
    expect(capped.increaseExhaustionBy(1)).toBe(capped);
  });

  it("defaults reduceExhaustionBy to 1", () => {
    expect(conditions().withExhaustion(2).reduceExhaustionBy().exhaustion).toBe(1);
  });

  it("clamps reduceExhaustionBy to 0 and returns the same instance at 0", () => {
    const zero = conditions().withExhaustion(2).reduceExhaustionBy(5);
    expect(zero.exhaustion).toBe(0);
    expect(zero.reduceExhaustionBy(1)).toBe(zero);
  });

  it("returns the same frozen instance when withExhaustion matches current level", () => {
    const state = conditions().withExhaustion(2);
    expect(state.withExhaustion(2)).toBe(state);
  });

  it("returns the same frozen instance when increaseExhaustionBy receives 0", () => {
    const state = conditions().withExhaustion(2);
    expect(state.increaseExhaustionBy(0)).toBe(state);
  });

  it("returns the same frozen instance when reduceExhaustionBy receives 0", () => {
    const state = conditions().withExhaustion(2);
    expect(state.reduceExhaustionBy(0)).toBe(state);
  });

  it.each([-1, 7])("rejects out-of-range withExhaustion(%i)", (level) => {
    expect(() => conditions().withExhaustion(level)).toThrow(RangeError);
  });

  it("rejects negative increaseExhaustionBy", () => {
    expect(() => conditions().increaseExhaustionBy(-1)).toThrow(RangeError);
  });

  it("rejects negative reduceExhaustionBy", () => {
    expect(() => conditions().reduceExhaustionBy(-1)).toThrow(RangeError);
  });

  it("suppresses exhaustion effects while immune to Exhaustion", () => {
    const state = conditions().withExhaustion(6).withImmunity(Condition.EXHAUSTION, "Undead");
    expect(state.has(Condition.EXHAUSTION)).toBe(false);
    expect(state.exhaustionPenalty).toBe(0);
    expect(state.speedReduction).toBe(0);
    expect(state.isDeadFromExhaustion).toBe(false);
    expect(state.effectiveSpeed(30)).toBe(30);
  });

  it("blocks exhaustion increases while immune to Exhaustion", () => {
    const immune = conditions().withImmunity(Condition.EXHAUSTION);
    expect(immune.increaseExhaustionBy(1)).toBe(immune);
    expect(immune.withExhaustion(2)).toBe(immune);
  });

  it("still allows reducing stored exhaustion while immune to Exhaustion", () => {
    const state = conditions().withExhaustion(3).withImmunity(Condition.EXHAUSTION);
    expect(state.reduceExhaustionBy(1).exhaustion).toBe(2);
    expect(state.withExhaustion(0).exhaustion).toBe(0);
  });

  it("preserves exhaustion across condition and immunity updates", () => {
    const state = conditions()
      .withExhaustion(2)
      .withCondition(Condition.BLINDED)
      .withImmunity(Condition.CHARMED)
      .withoutCondition(Condition.BLINDED)
      .withoutImmunity(Condition.CHARMED);
    expect(state.exhaustion).toBe(2);
  });

  it.each([
    Condition.GRAPPLED, Condition.PARALYZED, Condition.PETRIFIED, Condition.RESTRAINED, Condition.UNCONSCIOUS,
  ])("sets isSpeedZero and effectiveSpeed to 0 when %s is active", (cond) => {
    const state = conditions().withCondition(cond);
    expect(state.isSpeedZero).toBe(true);
    expect(state.effectiveSpeed(30)).toBe(0);
  });

  it("does not set isSpeedZero when Stunned is active", () => {
    const stunned = conditions().withCondition(Condition.STUNNED);
    expect(stunned.isSpeedZero).toBe(false);
    expect(stunned.effectiveSpeed(30)).toBe(30);
  });

  it("rejects negative baseSpeed in effectiveSpeed", () => {
    expect(() => conditions().effectiveSpeed(-5)).toThrow(RangeError);
  });

  it.each([Condition.PARALYZED, Condition.UNCONSCIOUS])("reports autoCriticalWithin5Ft as true for %s", (cond) => {
    expect(conditions().withCondition(cond).autoCriticalWithin5Ft).toBe(true);
  });

  it("reports autoCriticalWithin5Ft as false for all other standard conditions", () => {
    for (const cond of STANDARD_CONDITIONS) {
      if (cond === Condition.PARALYZED || cond === Condition.UNCONSCIOUS) continue;
      const state = cond === Condition.EXHAUSTION ? conditions().withExhaustion(1) : conditions().withCondition(cond);
      expect(state.autoCriticalWithin5Ft).toBe(false);
    }
  });

  it("round-trips exhaustion through JSON and Conditions constructor", () => {
    const original = conditions().withExhaustion(4).withCondition(Condition.POISONED);
    expect(new Conditions(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });
});
