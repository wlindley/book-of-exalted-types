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

  it("normalizes names to match standard constants and creates custom skills", () => {
    expect(skill("  Sleight of Hand \t")).toBe(Skill.SLEIGHT_OF_HAND);
    expect(skill("Animal Handling")).toBe(Skill.ANIMAL_HANDLING);
    expect(skill("Sailing")).toBe("sailing");
  });

  it("throws RangeError for empty or whitespace-only skill names", () => {
    expect(() => skill("")).toThrow(RangeError);
    expect(() => skill("   ")).toThrow(RangeError);
  });

  it("identifies standard skills and resolves their SRD default abilities", () => {
    const custom = skill("sailing");
    expect(isStandardSkill(Skill.STEALTH)).toBe(true);
    expect(isStandardSkill(custom)).toBe(false);
    expect(defaultAbilityOf(Skill.ATHLETICS)).toBe(Ability.STR);
    expect(defaultAbilityOf(Skill.SLEIGHT_OF_HAND)).toBe(Ability.DEX);
    expect(defaultAbilityOf(Skill.ARCANA)).toBe(Ability.INT);
    expect(defaultAbilityOf(Skill.PERCEPTION)).toBe(Ability.WIS);
    expect(defaultAbilityOf(Skill.PERSUASION)).toBe(Ability.CHA);
    expect(() => defaultAbilityOf(custom as never)).toThrow(RangeError);
  });
});
