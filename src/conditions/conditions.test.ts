import { describe, expect, it } from "vitest";
import { INDEFINITE_DURATION } from "../duration/index.js";
import { Condition, Conditions, condition, conditions, isStandardCondition, type CustomCondition } from "./index.js";

describe("Conditions", () => {
  it("returns a shared empty frozen instance from conditions()", () => {
    const empty = conditions();
    expect(conditions()).toBe(empty);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(empty.entries).toEqual([]);
    expect(empty.effectiveConditions).toEqual([]);
  });

  it("applies a condition with source and originId", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { source: "Frightful Presence", originId: "Dragon-1" });
    expect(state.has(Condition.FRIGHTENED)).toBe(true);
    expect(state.entries).toEqual([
      { condition: Condition.FRIGHTENED, duration: INDEFINITE_DURATION, source: "Frightful Presence", originId: "Dragon-1" },
    ]);
  });

  it("accepts a source string shorthand on withCondition and withoutCondition", () => {
    const state = conditions()
      .withCondition(Condition.POISONED, "Viper")
      .withCondition(Condition.POISONED, "Trap");
    expect(state.withoutCondition(Condition.POISONED, "Viper").entries).toEqual([
      { condition: Condition.POISONED, duration: INDEFINITE_DURATION, source: "Trap" },
    ]);
  });

  it("preserves case sensitivity in originId", () => {
    const state = conditions()
      .withCondition(Condition.FRIGHTENED, { originId: "Dragon-1" })
      .withCondition(Condition.FRIGHTENED, { originId: "dragon-1" });
    expect(state.entries).toHaveLength(2);
    expect(state.withoutCondition(Condition.FRIGHTENED, { originId: "Dragon-1" }).entries).toEqual([
      { condition: Condition.FRIGHTENED, duration: INDEFINITE_DURATION, originId: "dragon-1" },
    ]);
  });

  it("supports custom conditions created via condition()", () => {
    const dazed = condition("Dazed");
    expect(isStandardCondition(dazed)).toBe(false);
    expect(conditions().withCondition(dazed as CustomCondition).has(dazed)).toBe(true);
  });

  it("rejects blank originId strings", () => {
    expect(() => conditions().withCondition(Condition.CHARMED, { originId: "   " })).toThrow(RangeError);
  });

  it("rejects Exhaustion in deserialized condition entries", () => {
    expect(() => new Conditions(JSON.parse('{"entries":[{"condition":"exhaustion"}]}'))).toThrow(RangeError);
  });

  it("deduplicates identical entries passed to the constructor", () => {
    const state = new Conditions({
      entries: [{ condition: Condition.BLINDED, source: "Fog" }, { condition: Condition.BLINDED, source: "Fog" }],
    });
    expect(state.entries).toHaveLength(1);
  });

  it("returns the same frozen instance when re-adding an identical condition entry", () => {
    const state = conditions().withCondition(Condition.BLINDED, { source: "Blindness" });
    expect(state.withCondition(Condition.BLINDED, { source: "Blindness" })).toBe(state);
  });

  it("removes only the entry matching source when multiple sources exist", () => {
    const state = conditions()
      .withCondition(Condition.RESTRAINED, { source: "Web" })
      .withCondition(Condition.RESTRAINED, { source: "Entangle" });
    expect(state.withoutCondition(Condition.RESTRAINED, { source: "Web" }).entries).toEqual([
      { condition: Condition.RESTRAINED, duration: INDEFINITE_DURATION, source: "Entangle" },
    ]);
  });

  it("removes all entries for a condition when withoutCondition has no filter", () => {
    const state = conditions()
      .withCondition(Condition.RESTRAINED, { source: "Web" })
      .withCondition(Condition.RESTRAINED, { source: "Entangle" });
    expect(state.withoutCondition(Condition.RESTRAINED).has(Condition.RESTRAINED)).toBe(false);
  });

  it("returns the same frozen instance when withoutCondition matches nothing", () => {
    const state = conditions().withCondition(Condition.BLINDED);
    expect(state.withoutCondition(Condition.DEAFENED)).toBe(state);
  });

  it.each([Condition.PARALYZED, Condition.PETRIFIED, Condition.STUNNED, Condition.UNCONSCIOUS])(
    "implies Incapacitated when %s is active",
    (cond) => {
      const state = conditions().withCondition(cond);
      expect(state.has(Condition.INCAPACITATED)).toBe(true);
      expect(state.effectiveConditions).toContain(Condition.INCAPACITATED);
    },
  );

  it("does not imply Blinded or Deafened from Unconscious", () => {
    const state = conditions().withCondition(Condition.UNCONSCIOUS);
    expect(state.has(Condition.BLINDED)).toBe(false);
    expect(state.has(Condition.DEAFENED)).toBe(false);
  });

  it("applies Prone when adding Unconscious via withCondition", () => {
    expect(conditions().withCondition(Condition.UNCONSCIOUS).has(Condition.PRONE)).toBe(true);
  });

  it("enforces Prone alongside Unconscious when constructed directly", () => {
    expect(new Conditions({ entries: [{ condition: Condition.UNCONSCIOUS }] }).has(Condition.PRONE)).toBe(true);
  });

  it("leaves Prone active after removing Unconscious", () => {
    const awake = conditions().withCondition(Condition.UNCONSCIOUS).withoutCondition(Condition.UNCONSCIOUS);
    expect(awake.has(Condition.UNCONSCIOUS)).toBe(false);
    expect(awake.has(Condition.PRONE)).toBe(true);
  });

  it("returns the same frozen instance when removing Prone while Unconscious even if Prone preceded Unconscious", () => {
    const state = conditions().withCondition(Condition.PRONE).withCondition(Condition.UNCONSCIOUS);
    expect(state.withoutCondition(Condition.PRONE)).toBe(state);
  });

  it("round-trips populated Conditions losslessly through JSON and constructor", () => {
    const original = conditions()
      .withCondition(Condition.FRIGHTENED, { source: "Dragon", originId: "dragon-1" })
      .withCondition(Condition.UNCONSCIOUS, { source: "Sleep" });
    expect(new Conditions(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("rejects blank originId in withoutCondition", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { originId: "dragon-1" });
    expect(() => state.withoutCondition(Condition.FRIGHTENED, { originId: "   " })).toThrow(RangeError);
  });

  it("trims originId when adding a condition", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { originId: "  dragon-1 " });
    expect(state.originsOf(Condition.FRIGHTENED)).toEqual(["dragon-1"]);
  });

  it("trims originId when removing a condition", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { originId: "dragon-1" });
    expect(state.withoutCondition(Condition.FRIGHTENED, { originId: " dragon-1  " }).has(Condition.FRIGHTENED)).toBe(
      false,
    );
  });
});
