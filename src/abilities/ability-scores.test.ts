import { describe, expect, it } from "vitest";
import { Ability, AbilityScores, type AbilityScoresInit } from "./index.js";

const SAMPLE_INIT: AbilityScoresInit = {
  [Ability.STR]: 10, [Ability.DEX]: 18, [Ability.CON]: 14,
  [Ability.INT]: 8, [Ability.WIS]: 15, [Ability.CHA]: 1,
};

describe("AbilityScores", () => {
  it("stores all six scores as readonly properties", () => {
    const scores = new AbilityScores(SAMPLE_INIT);

    expect(scores.strength).toBe(10);
    expect(scores.dexterity).toBe(18);
    expect(scores.constitution).toBe(14);
    expect(scores.intelligence).toBe(8);
    expect(scores.wisdom).toBe(15);
    expect(scores.charisma).toBe(1);
  });

  it("freezes AbilityScores instances", () => {
    expect(Object.isFrozen(new AbilityScores(SAMPLE_INIT))).toBe(true);
  });

  it("accepts plain lowercase ability names in init", () => {
    const scores = new AbilityScores({
      strength: 10, dexterity: 18, constitution: 14,
      intelligence: 8, wisdom: 15, charisma: 1,
    });
    expect(scores.dexterity).toBe(18);
  });

  it("supports uncapped scores above 30", () => {
    const scores = new AbilityScores({ ...SAMPLE_INIT, [Ability.STR]: 40 });
    expect(scores.scoreOf(Ability.STR)).toBe(40);
  });

  it("looks up scores by Ability enum key", () => {
    const scores = new AbilityScores(SAMPLE_INIT);

    expect(scores.scoreOf(Ability.STR)).toBe(10);
    expect(scores.scoreOf(Ability.DEX)).toBe(18);
    expect(scores.scoreOf(Ability.CON)).toBe(14);
    expect(scores.scoreOf(Ability.INT)).toBe(8);
    expect(scores.scoreOf(Ability.WIS)).toBe(15);
    expect(scores.scoreOf(Ability.CHA)).toBe(1);
  });

  it.each([
    [1, -5], [2, -4], [3, -4], [8, -1], [9, -1], [10, 0],
    [11, 0], [12, 1], [15, 2], [18, 4], [20, 5], [30, 10], [40, 15],
  ])("computes modifier %i -> %i per SRD 5.2.1", (score, expected) => {
    const scores = new AbilityScores({ ...SAMPLE_INIT, [Ability.STR]: score });
    expect(scores.modifierOf(Ability.STR)).toBe(expected);
  });

  it("returns a new AbilityScores when updating an ability with a different score", () => {
    const original = new AbilityScores(SAMPLE_INIT);
    const updated = original.with(Ability.STR, 19);

    expect(updated).not.toBe(original);
    expect(updated.strength).toBe(19);
    expect(updated.dexterity).toBe(18);
    expect(original.strength).toBe(10);
  });

  it("returns the same frozen instance when updating an ability with its current score", () => {
    const original = new AbilityScores(SAMPLE_INIT);
    expect(original.with(Ability.DEX, 18)).toBe(original);
  });

  it("round-trips cleanly through JSON serialization", () => {
    const original = new AbilityScores(SAMPLE_INIT);
    const parsed = JSON.parse(JSON.stringify(original)) as AbilityScoresInit;
    expect(new AbilityScores(parsed)).toEqual(original);
  });

  it("throws RangeError when an ability key is missing from init", () => {
    const partial = { strength: 10 } as unknown as AbilityScoresInit;
    expect(() => new AbilityScores(partial)).toThrow(RangeError);
  });

  it.each([
    ["zero", Ability.STR, 0],
    ["negative", Ability.DEX, -2],
    ["non-integer", Ability.CON, 10.5],
    ["NaN", Ability.INT, Number.NaN],
    ["infinite", Ability.WIS, Number.POSITIVE_INFINITY],
    ["unsafe integer", Ability.CHA, Number.MAX_SAFE_INTEGER + 1],
  ])("throws RangeError for %s score", (_label, ability, score) => {
    expect(() => new AbilityScores({ ...SAMPLE_INIT, [ability]: score })).toThrow(RangeError);
  });

  it.each(["luck", "toString", "constructor", "__proto__"])(
    "throws RangeError when scoreOf receives unknown runtime ability %j",
    (unknown) => {
      expect(() => new AbilityScores(SAMPLE_INIT).scoreOf(unknown as Ability)).toThrow(RangeError);
    },
  );

  it("throws RangeError when modifierOf receives an unknown runtime ability", () => {
    expect(() => new AbilityScores(SAMPLE_INIT).modifierOf("luck" as Ability)).toThrow(RangeError);
  });

  it("throws RangeError when with receives an unknown runtime ability", () => {
    expect(() => new AbilityScores(SAMPLE_INIT).with("luck" as Ability, 12)).toThrow(RangeError);
  });

  it("throws RangeError when with receives an invalid score", () => {
    expect(() => new AbilityScores(SAMPLE_INIT).with(Ability.STR, 0)).toThrow(RangeError);
  });
});
