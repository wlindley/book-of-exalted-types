import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import {
  RawAbilityCheck,
  Skill,
  SkillCheck,
  abilityCheck,
  skill,
  skillCheck,
} from "./index.js";

describe("AbilityCheck prompts", () => {
  it("constructs frozen RawAbilityCheck and SkillCheck prompts", () => {
    const raw = abilityCheck(Ability.INT);
    const standard = skillCheck(Skill.STEALTH);
    const overridden = skillCheck(Skill.STEALTH, Ability.STR);
    const custom = skillCheck(skill("Sailing"), Ability.WIS);

    expect(raw).toBeInstanceOf(RawAbilityCheck);
    expect(standard).toBeInstanceOf(SkillCheck);
    expect(Object.isFrozen(raw)).toBe(true);
    expect(Object.isFrozen(overridden)).toBe(true);
    expect(standard.ability).toBeUndefined();
    expect(overridden.ability).toBe(Ability.STR);
    expect(custom.skill).toBe("sailing");
  });

  it("serializes RawAbilityCheck and SkillCheck cleanly to JSON", () => {
    expect(JSON.parse(JSON.stringify(abilityCheck(Ability.INT)))).toEqual({
      kind: "ability",
      ability: "intelligence",
    });
    expect(JSON.parse(JSON.stringify(skillCheck(Skill.STEALTH)))).toEqual({
      kind: "skill",
      skill: "stealth",
    });
    expect(JSON.parse(JSON.stringify(skillCheck(Skill.STEALTH, Ability.STR)))).toEqual({
      kind: "skill",
      skill: "stealth",
      ability: "strength",
    });
  });

  it("throws RangeError for unknown runtime abilities on checks", () => {
    expect(() => abilityCheck("luck" as Ability)).toThrow(RangeError);
    expect(() => skillCheck(Skill.STEALTH, "luck" as Ability)).toThrow(RangeError);
  });
});
