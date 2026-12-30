import { describe, expect, it } from "vitest";
import { Condition, STANDARD_CONDITIONS, conditions } from "./index.js";

describe("Derived speed and critical condition queries", () => {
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
});
