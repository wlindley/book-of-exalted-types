import { describe, expect, it } from "vitest";
import {
  Ability,
  AbilityScores,
  PartialAbilityScores,
  partialAbilityScores,
  type AbilityScoreLookup,
  type PartialAbilityScoresInit,
} from "./index.js";

describe("PartialAbilityScores", () => {
  it("creates an empty frozen instance via partialAbilityScores()", () => {
    const empty = partialAbilityScores();

    expect(Object.isFrozen(empty)).toBe(true);
    expect(empty.value(Ability.STR)).toBeUndefined();
    expect(empty.modifier(Ability.STR)).toBeUndefined();
    expect(empty.has(Ability.STR)).toBe(false);
    expect(Object.keys(empty)).toEqual([]);
  });

  it("returns the same shared frozen instance from partialAbilityScores()", () => {
    expect(partialAbilityScores()).toBe(partialAbilityScores());
  });

  it("constructs an empty frozen instance when init is omitted", () => {
    const empty = new PartialAbilityScores();

    expect(Object.isFrozen(empty)).toBe(true);
    expect(Object.keys(empty)).toEqual([]);
  });

  it("stores only provided ability scores as readonly properties", () => {
    const scores = new PartialAbilityScores({
      [Ability.INT]: 16,
      [Ability.WIS]: 14,
      [Ability.CHA]: 18,
    });

    expect(Object.isFrozen(scores)).toBe(true);
    expect(scores.intelligence).toBe(16);
    expect(scores.wisdom).toBe(14);
    expect(scores.charisma).toBe(18);
    expect(scores.strength).toBeUndefined();
    expect(scores.dexterity).toBeUndefined();
    expect(scores.constitution).toBeUndefined();
    expect(Object.keys(scores)).toEqual(["intelligence", "wisdom", "charisma"]);
  });

  it("stores all six scores when all abilities are provided", () => {
    const scores = new PartialAbilityScores({
      strength: 10,
      dexterity: 12,
      constitution: 14,
      intelligence: 16,
      wisdom: 18,
      charisma: 20,
    });

    expect(scores.strength).toBe(10);
    expect(scores.dexterity).toBe(12);
    expect(scores.constitution).toBe(14);
    expect(scores.intelligence).toBe(16);
    expect(scores.wisdom).toBe(18);
    expect(scores.charisma).toBe(20);
  });

  it("checks presence via has() for present and missing abilities", () => {
    const scores = new PartialAbilityScores({ [Ability.WIS]: 15 });

    expect(scores.has(Ability.WIS)).toBe(true);
    expect(scores.has(Ability.STR)).toBe(false);
  });

  it("computes modifiers for present abilities and returns undefined for missing abilities", () => {
    const scores = new PartialAbilityScores({ [Ability.INT]: 15, [Ability.CHA]: 8 });

    expect(scores.modifier(Ability.INT)).toBe(2);
    expect(scores.modifier(Ability.CHA)).toBe(-1);
    expect(scores.modifier(Ability.DEX)).toBeUndefined();
  });

  it("satisfies AbilityScoreLookup for both AbilityScores and PartialAbilityScores", () => {
    const full: AbilityScoreLookup = new AbilityScores({
      strength: 10, dexterity: 12, constitution: 14,
      intelligence: 16, wisdom: 18, charisma: 20,
    });
    const partial: AbilityScoreLookup = new PartialAbilityScores({ [Ability.WIS]: 14 });

    expect(full.value(Ability.STR)).toBe(10);
    expect(full.modifier(Ability.WIS)).toBe(4);
    expect(partial.value(Ability.WIS)).toBe(14);
    expect(partial.modifier(Ability.STR)).toBeUndefined();
  });

  it("adds a new ability score immutably with with()", () => {
    const original = new PartialAbilityScores({ [Ability.INT]: 16 });
    const updated = original.with(Ability.WIS, 14);

    expect(updated).not.toBe(original);
    expect(updated.value(Ability.INT)).toBe(16);
    expect(updated.value(Ability.WIS)).toBe(14);
    expect(original.value(Ability.WIS)).toBeUndefined();
  });

  it("updates an existing ability score immutably with with()", () => {
    const original = new PartialAbilityScores({ [Ability.INT]: 16, [Ability.WIS]: 14 });
    const updated = original.with(Ability.INT, 18);

    expect(updated).not.toBe(original);
    expect(updated.value(Ability.INT)).toBe(18);
    expect(updated.value(Ability.WIS)).toBe(14);
    expect(original.value(Ability.INT)).toBe(16);
  });

  it("returns the same frozen instance when with() sets an unchanged score", () => {
    const original = new PartialAbilityScores({ [Ability.INT]: 16 });
    expect(original.with(Ability.INT, 16)).toBe(original);
  });

  it("removes an ability score immutably with without()", () => {
    const original = new PartialAbilityScores({ [Ability.INT]: 16, [Ability.WIS]: 14 });
    const updated = original.without(Ability.INT);

    expect(updated).not.toBe(original);
    expect(updated.has(Ability.INT)).toBe(false);
    expect(updated.value(Ability.WIS)).toBe(14);
    expect(original.value(Ability.INT)).toBe(16);
  });

  it("returns the same frozen instance when without() targets an absent ability", () => {
    const original = new PartialAbilityScores({ [Ability.INT]: 16 });
    expect(original.without(Ability.STR)).toBe(original);
  });

  it("round-trips cleanly through JSON serialization", () => {
    const original = new PartialAbilityScores({
      [Ability.INT]: 16,
      [Ability.WIS]: 14,
      [Ability.CHA]: 18,
    });
    const parsed = JSON.parse(JSON.stringify(original)) as PartialAbilityScoresInit;

    expect(parsed).toEqual({ intelligence: 16, wisdom: 14, charisma: 18 });
    expect(new PartialAbilityScores(parsed)).toEqual(original);
  });

  it.each([
    ["zero", 0],
    ["negative", -3],
    ["non-integer", 12.5],
    ["NaN", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["unsafe integer", Number.MAX_SAFE_INTEGER + 1],
  ])("throws RangeError in constructor for %s score", (_label, score) => {
    expect(() => new PartialAbilityScores({ [Ability.INT]: score })).toThrow(RangeError);
  });

  it("throws RangeError when with() receives an invalid score", () => {
    expect(() => partialAbilityScores().with(Ability.WIS, 0)).toThrow(RangeError);
  });
});
