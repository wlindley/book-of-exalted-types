import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import {
  STANDARD_SKILLS,
  Skill,
  defaultAbilityOf,
  isStandardSkill,
  skill,
} from "./index.js";

describe("Skill and skill()", () => {
  it("exposes all 18 frozen SRD 5.2.1 standard skills with space-separated names", () => {
    expect(STANDARD_SKILLS).toEqual([
      "acrobatics", "animal handling", "arcana", "athletics", "deception",
      "history", "insight", "intimidation", "investigation", "medicine",
      "nature", "perception", "performance", "persuasion", "religion",
      "sleight of hand", "stealth", "survival",
    ]);
    expect(Object.isFrozen(STANDARD_SKILLS)).toBe(true);
    expect(Object.isFrozen(Skill)).toBe(true);
  });

  it("preserves an exact 18-element tuple type on STANDARD_SKILLS", () => {
    const first: "acrobatics" = STANDARD_SKILLS[0];
    const last: "survival" = STANDARD_SKILLS[17];
    const length: 18 = STANDARD_SKILLS.length;

    expect(first).toBe("acrobatics");
    expect(last).toBe("survival");
    expect(length).toBe(18);
  });

  it("normalizes names to match standard constants and creates custom skills", () => {
    expect(skill("  Sleight of Hand \t")).toBe(Skill.SLEIGHT_OF_HAND);
    expect(skill("Animal Handling")).toBe(Skill.ANIMAL_HANDLING);
    expect(skill("Sailing")).toBe("sailing");
  });

  it("collapses internal whitespace to a single space to match standard skills", () => {
    expect(skill("Animal   Handling")).toBe(Skill.ANIMAL_HANDLING);
    expect(skill("Sleight\t of\n Hand")).toBe(Skill.SLEIGHT_OF_HAND);
  });

  it.each(["", "   "])("throws RangeError for blank skill name %j", (input) => {
    expect(() => skill(input)).toThrow(RangeError);
  });

  it.each([null, undefined, 42])(
    "throws TypeError for non-string skill name %j",
    (input) => {
      expect(() => skill(input as never)).toThrow(new TypeError("Skill must be a string"));
    },
  );

  it("distinguishes standard and custom skills", () => {
    expect(isStandardSkill(Skill.STEALTH)).toBe(true);
    expect(isStandardSkill(skill("sailing"))).toBe(false);
    expect(isStandardSkill(skill("toString"))).toBe(false);
  });

  it.each([
    [Skill.ATHLETICS, Ability.STR], [Skill.ACROBATICS, Ability.DEX],
    [Skill.SLEIGHT_OF_HAND, Ability.DEX], [Skill.STEALTH, Ability.DEX],
    [Skill.ARCANA, Ability.INT], [Skill.HISTORY, Ability.INT],
    [Skill.INVESTIGATION, Ability.INT], [Skill.NATURE, Ability.INT],
    [Skill.RELIGION, Ability.INT], [Skill.ANIMAL_HANDLING, Ability.WIS],
    [Skill.INSIGHT, Ability.WIS], [Skill.MEDICINE, Ability.WIS],
    [Skill.PERCEPTION, Ability.WIS], [Skill.SURVIVAL, Ability.WIS],
    [Skill.DECEPTION, Ability.CHA], [Skill.INTIMIDATION, Ability.CHA],
    [Skill.PERFORMANCE, Ability.CHA], [Skill.PERSUASION, Ability.CHA],
  ] as const)("maps %s to default ability %s", (stdSkill, expected) => {
    expect(defaultAbilityOf(stdSkill)).toBe(expected);
  });

  it("throws RangeError from defaultAbilityOf for non-standard skills", () => {
    expect(() => defaultAbilityOf(skill("sailing") as never)).toThrow(RangeError);
    expect(() => defaultAbilityOf(skill("constructor") as never)).toThrow(RangeError);
  });
});
