import { describe, expect, it } from "vitest";
import { Condition, type ConditionSubject, conditions } from "./index.js";

describe("Conditions.originsOf and ConditionSubject", () => {
  it("returns an empty array when no entries match", () => {
    expect(conditions().originsOf(Condition.FRIGHTENED)).toEqual([]);
  });

  it("freezes empty and non-empty originsOf results", () => {
    const empty = conditions().originsOf(Condition.FRIGHTENED);
    const active = conditions().withCondition(Condition.FRIGHTENED, { originId: "dragon-1" }).originsOf(Condition.FRIGHTENED);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(Object.isFrozen(active)).toBe(true);
  });

  it("returns deduplicated case-sensitive originIds in insertion order", () => {
    const state = conditions()
      .withCondition(Condition.FRIGHTENED, { source: "Aura", originId: "Dragon-1" })
      .withCondition(Condition.FRIGHTENED, { source: "Spell", originId: "Dragon-1" })
      .withCondition(Condition.FRIGHTENED, { originId: "dragon-1" })
      .withCondition(Condition.FRIGHTENED, { source: "Anonymous" });
    expect(state.originsOf(Condition.FRIGHTENED)).toEqual(["Dragon-1", "dragon-1"]);
  });

  it("returns an empty origins list when the condition is suppressed by immunity", () => {
    const state = conditions()
      .withCondition(Condition.CHARMED, { originId: "vampire-1" })
      .withImmunity(Condition.CHARMED, "Calm Emotions");
    expect(state.originsOf(Condition.CHARMED)).toEqual([]);
  });

  it("returns an empty array for Poisoned origins while Petrified", () => {
    const state = conditions()
      .withCondition(Condition.POISONED, { originId: "viper-1" })
      .withCondition(Condition.PETRIFIED);
    expect(state.originsOf(Condition.POISONED)).toEqual([]);
  });

  it("returns an empty array for Exhaustion", () => {
    expect(conditions().withExhaustion(2).originsOf(Condition.EXHAUSTION)).toEqual([]);
  });

  it("accepts an identified holder as ConditionSubject", () => {
    const identified: ConditionSubject = { id: "pc-1", conditions: conditions() };
    expect(identified.id).toBe("pc-1");
  });

  it("accepts an anonymous holder without id as ConditionSubject", () => {
    const anonymous: ConditionSubject = { conditions: conditions() };
    expect(anonymous.id).toBeUndefined();
  });
});
