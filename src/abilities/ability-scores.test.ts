import { describe, expect, it } from "vitest";
import { Ability, AbilityScores, type AbilityScoresInit } from "./index.js";

function abilityScoresInit(
  str = 10, dex = 10, con = 10, int = 10, wis = 10, cha = 10,
): AbilityScoresInit {
  return {
    [Ability.STR]: str, [Ability.DEX]: dex, [Ability.CON]: con,
    [Ability.INT]: int, [Ability.WIS]: wis, [Ability.CHA]: cha,
  };
}

function abilityScores(
  str = 10, dex = 10, con = 10, int = 10, wis = 10, cha = 10,
): AbilityScores {
  return new AbilityScores(abilityScoresInit(str, dex, con, int, wis, cha));
}

describe("AbilityScores", () => {
  it("stores all six scores as readonly properties", () => {
    const scores = abilityScores(10, 18, 14, 8, 15, 1);

    expect(scores.strength).toBe(10);
    expect(scores.dexterity).toBe(18);
    expect(scores.constitution).toBe(14);
    expect(scores.intelligence).toBe(8);
    expect(scores.wisdom).toBe(15);
    expect(scores.charisma).toBe(1);
  });

  it("freezes AbilityScores instances", () => {
    expect(Object.isFrozen(abilityScores())).toBe(true);
  });

  it("accepts plain lowercase ability names in init", () => {
    const scores = new AbilityScores({
      strength: 10, dexterity: 18, constitution: 14,
      intelligence: 8, wisdom: 15, charisma: 1,
    });
    expect(scores.dexterity).toBe(18);
  });

  it("supports uncapped scores above 30", () => {
    expect(abilityScores(40).value(Ability.STR)).toBe(40);
  });

  it("looks up scores by Ability enum key", () => {
    const scores = abilityScores(10, 18, 14, 8, 15, 1);

    expect(scores.value(Ability.STR)).toBe(10);
    expect(scores.value(Ability.DEX)).toBe(18);
    expect(scores.value(Ability.CON)).toBe(14);
    expect(scores.value(Ability.INT)).toBe(8);
    expect(scores.value(Ability.WIS)).toBe(15);
    expect(scores.value(Ability.CHA)).toBe(1);
  });

  it.each([
    [1, -5], [2, -4], [3, -4], [8, -1], [9, -1], [10, 0],
    [11, 0], [12, 1], [15, 2], [18, 4], [20, 5], [30, 10], [40, 15],
  ])("computes modifier %i -> %i per SRD 5.2.1", (score, expected) => {
    expect(abilityScores(score).modifier(Ability.STR)).toBe(expected);
  });

  it("returns a new AbilityScores when updating an ability with a different score", () => {
    const original = abilityScores(10, 18, 14, 8, 15, 1);
    const updated = original.with(Ability.STR, 19);

    expect(updated).not.toBe(original);
    expect(updated.strength).toBe(19);
    expect(updated.dexterity).toBe(18);
    expect(original.strength).toBe(10);
  });

  it("returns the same frozen instance when updating an ability with its current score", () => {
    const original = abilityScores(10, 18, 14, 8, 15, 1);
    expect(original.with(Ability.DEX, 18)).toBe(original);
  });

  it("round-trips cleanly through JSON serialization", () => {
    const original = abilityScores(10, 18, 14, 8, 15, 1);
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
    expect(() => new AbilityScores({ ...abilityScoresInit(), [ability]: score })).toThrow(RangeError);
  });

  it.each(["luck", "toString", "constructor", "__proto__"])(
    "throws RangeError when value receives unknown runtime ability %j",
    (unknown) => {
      expect(() => abilityScores().value(unknown as Ability)).toThrow(RangeError);
    },
  );

  it("throws RangeError when modifier receives an unknown runtime ability", () => {
    expect(() => abilityScores().modifier("luck" as Ability)).toThrow(RangeError);
  });

  it("throws RangeError when with receives an unknown runtime ability", () => {
    expect(() => abilityScores().with("luck" as Ability, 12)).toThrow(RangeError);
  });

  it("throws RangeError when with receives an invalid score", () => {
    expect(() => abilityScores().with(Ability.STR, 0)).toThrow(RangeError);
  });
});
