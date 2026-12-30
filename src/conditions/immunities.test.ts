import { describe, expect, it } from "vitest";
import { Condition, Conditions, conditions } from "./index.js";

describe("Condition immunities", () => {
  it("defaults immunities to a frozen empty array", () => {
    expect(conditions().immunities).toEqual([]);
    expect(Object.isFrozen(conditions().immunities)).toBe(true);
  });

  it("suppresses immune conditions without stripping stored entries", () => {
    const immune = conditions()
      .withCondition(Condition.POISONED, { source: "Viper" })
      .withImmunity(Condition.POISONED, "Heroes' Feast");
    expect(immune.isImmuneTo(Condition.POISONED)).toBe(true);
    expect(immune.has(Condition.POISONED)).toBe(false);
    expect(immune.entries).toHaveLength(1);
    expect(immune.effectiveConditions).not.toContain(Condition.POISONED);
  });

  it("restores a suppressed condition when its immunity is removed", () => {
    const immune = conditions()
      .withCondition(Condition.POISONED, { source: "Viper" })
      .withImmunity(Condition.POISONED, "Heroes' Feast");
    expect(immune.withoutImmunity(Condition.POISONED, "Heroes' Feast").has(Condition.POISONED)).toBe(true);
  });

  it("removes only the immunity entry matching source when multiple sources grant the same immunity", () => {
    const state = conditions()
      .withImmunity(Condition.POISONED, "Heroes' Feast")
      .withImmunity(Condition.POISONED, "Periapt");
    const afterOne = state.withoutImmunity(Condition.POISONED, "Heroes' Feast");
    expect(afterOne.isImmuneTo(Condition.POISONED)).toBe(true);
    expect(afterOne.immunities).toEqual([{ condition: Condition.POISONED, source: "Periapt" }]);
  });

  it("returns the same frozen instance when applying an immune condition", () => {
    const state = conditions().withImmunity(Condition.POISONED);
    expect(state.withCondition(Condition.POISONED)).toBe(state);
  });

  it("grants dynamic Poisoned immunity while Petrified without stripping Poisoned", () => {
    const state = conditions()
      .withCondition(Condition.POISONED, { source: "Viper" })
      .withCondition(Condition.PETRIFIED, { source: "Medusa" });
    expect(state.isImmuneTo(Condition.POISONED)).toBe(true);
    expect(state.has(Condition.POISONED)).toBe(false);
    expect(state.withCondition(Condition.POISONED)).toBe(state);
    expect(state.withoutCondition(Condition.PETRIFIED).has(Condition.POISONED)).toBe(true);
  });

  it("suppresses implied Incapacitated when immune to Incapacitated while Paralyzed", () => {
    const state = conditions().withCondition(Condition.PARALYZED).withImmunity(Condition.INCAPACITATED);
    expect(state.has(Condition.PARALYZED)).toBe(true);
    expect(state.has(Condition.INCAPACITATED)).toBe(false);
  });

  it("does not inject Prone when Unconscious is suppressed by Unconscious immunity", () => {
    const state = new Conditions({
      entries: [{ condition: Condition.UNCONSCIOUS }],
      immunities: [{ condition: Condition.UNCONSCIOUS }],
    });
    expect(state.has(Condition.PRONE)).toBe(false);
    expect(state.withoutImmunity(Condition.UNCONSCIOUS).has(Condition.PRONE)).toBe(true);
  });

  it("does not apply Prone with Unconscious when immune to Prone", () => {
    const state = conditions().withImmunity(Condition.PRONE, "Hover").withCondition(Condition.UNCONSCIOUS);
    expect(state.has(Condition.UNCONSCIOUS)).toBe(true);
    expect(state.has(Condition.PRONE)).toBe(false);
  });

  it("applies Prone automatically when Prone immunity ends while Unconscious", () => {
    const state = conditions().withImmunity(Condition.PRONE, "Hover").withCondition(Condition.UNCONSCIOUS);
    expect(state.withoutImmunity(Condition.PRONE).has(Condition.PRONE)).toBe(true);
  });

  it("accepts an array of conditions in withImmunity", () => {
    const state = conditions().withImmunity([Condition.CHARMED, Condition.EXHAUSTION], "Construct");
    expect(state.isImmuneTo(Condition.CHARMED)).toBe(true);
    expect(state.isImmuneTo(Condition.EXHAUSTION)).toBe(true);
  });

  it("returns the same frozen instance when withImmunity receives an empty array", () => {
    const state = conditions().withImmunity(Condition.CHARMED, "Construct");
    expect(state.withImmunity([])).toBe(state);
  });

  it("returns the same frozen instance when withImmunity re-adds an existing immunity", () => {
    const state = conditions().withImmunity(Condition.CHARMED, "Construct");
    expect(state.withImmunity(Condition.CHARMED, "Construct")).toBe(state);
  });

  it("returns the same frozen instance when withoutImmunity receives an empty array", () => {
    const state = conditions().withImmunity(Condition.CHARMED, "Construct");
    expect(state.withoutImmunity([])).toBe(state);
  });

  it("returns the same frozen instance when withoutImmunity matches no existing immunity", () => {
    const state = conditions().withImmunity(Condition.CHARMED, "Construct");
    expect(state.withoutImmunity(Condition.BLINDED)).toBe(state);
  });

  it("round-trips Conditions with immunities losslessly through JSON and constructor", () => {
    const original = conditions()
      .withCondition(Condition.FRIGHTENED, { source: "Dragon", originId: "dragon-1" })
      .withImmunity(Condition.CHARMED, "Fey Ancestry");
    expect(new Conditions(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });
});
