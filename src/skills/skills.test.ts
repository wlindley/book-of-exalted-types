import { describe, expect, it } from "vitest";
import {
  ProficiencyTier,
  Skill,
  Skills,
  skill,
  skills,
  type CustomSkill,
  type SkillsInit,
} from "./index.js";

describe("Skills", () => {
  it("defaults every skill to NONE and freezes instances", () => {
    const empty = skills();
    expect(empty.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
    expect(empty.proficiencies).toEqual([]);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(Object.isFrozen(empty.proficiencies)).toBe(true);
  });

  it("updates proficiency tiers immutably and removes NONE overrides", () => {
    const custom = skill("sailing") as CustomSkill;
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.EXPERTISE)
      .withProficiency(custom, ProficiencyTier.PROFICIENT);
    const downgraded = trained.withProficiency(Skill.STEALTH, ProficiencyTier.NONE);

    expect(trained.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
    expect(trained.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.EXPERTISE);
    expect(trained.proficiency(custom)).toBe(ProficiencyTier.PROFICIENT);
    expect(downgraded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
    expect(downgraded.proficiencies).toHaveLength(2);
  });

  it("strips NONE entries passed to the Skills constructor", () => {
    const initialized = new Skills({
      proficiencies: [{ skill: Skill.STEALTH, tier: ProficiencyTier.NONE }],
    });
    expect(initialized.proficiencies).toEqual([]);
  });

  it("returns the same frozen instance on no-op proficiency updates", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);
    expect(trained.withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)).toBe(trained);
    expect(trained.withProficiency(Skill.ARCANA, ProficiencyTier.NONE)).toBe(trained);
  });

  it("round-trips cleanly through JSON serialization", () => {
    const original = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);
    const parsed = JSON.parse(JSON.stringify(original)) as SkillsInit;
    expect(parsed).toEqual({
      proficiencies: [
        { skill: "stealth", tier: "expertise" },
        { skill: "perception", tier: "proficient" },
      ],
    });
    expect(new Skills(parsed)).toEqual(original);
  });

  it("rejects duplicate skills, invalid tiers, and empty skill names", () => {
    expect(() =>
      new Skills({
        proficiencies: [
          { skill: Skill.STEALTH, tier: ProficiencyTier.PROFICIENT },
          { skill: Skill.STEALTH, tier: ProficiencyTier.EXPERTISE },
        ],
      }),
    ).toThrow(RangeError);
    expect(() => skills().withProficiency(Skill.STEALTH, "master" as ProficiencyTier)).toThrow(
      RangeError,
    );
    expect(() => skills().withProficiency("" as CustomSkill, ProficiencyTier.PROFICIENT)).toThrow(
      RangeError,
    );
  });
});
