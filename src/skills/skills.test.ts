import { describe, expect, it } from "vitest";
import {
  ProficiencyTier,
  Skill,
  Skills,
  skill,
  skills,
  type SkillsInit,
} from "./index.js";

describe("Skills", () => {
  it("defaults every skill to NONE and deeply freezes instances", () => {
    const empty = skills();
    const trained = empty.withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(empty.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(Object.isFrozen(trained.proficiencies)).toBe(true);
    expect(Object.isFrozen(trained.proficiencies[0])).toBe(true);
  });

  it("upgrades, downgrades, and removes overrides while preserving entry order", () => {
    const sailing = skill("sailing");
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.EXPERTISE)
      .withProficiency(sailing, ProficiencyTier.PROFICIENT);
    const upgraded = trained.withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE);
    const downgraded = upgraded.withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);
    const removed = downgraded.withProficiency(Skill.STEALTH, ProficiencyTier.NONE);

    expect(upgraded.proficiencies.map((e) => e.skill)).toEqual([
      Skill.STEALTH, Skill.PERCEPTION, sailing,
    ]);
    expect(upgraded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.EXPERTISE);
    expect(downgraded.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.PROFICIENT);
    expect(removed.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
    expect(removed.proficiencies).toHaveLength(2);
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

  it("round-trips standard and custom skills cleanly through JSON serialization", () => {
    const original = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(skill("toString"), ProficiencyTier.PROFICIENT);
    const parsed = JSON.parse(JSON.stringify(original)) as SkillsInit;
    expect(parsed).toEqual({
      proficiencies: [
        { skill: "stealth", tier: "expertise" },
        { skill: "tostring", tier: "proficient" },
      ],
    });
    expect(new Skills(parsed)).toEqual(original);
  });

  it("throws RangeError on duplicate skills in constructor", () => {
    expect(() =>
      new Skills({
        proficiencies: [
          { skill: Skill.STEALTH, tier: ProficiencyTier.PROFICIENT },
          { skill: " Stealth " as Skill, tier: ProficiencyTier.EXPERTISE },
        ],
      }),
    ).toThrow(RangeError);
  });

  it("throws RangeError on invalid proficiency tier", () => {
    expect(() => skills().withProficiency(Skill.STEALTH, "master" as ProficiencyTier)).toThrow(
      RangeError,
    );
  });

  it("throws RangeError on empty skill name", () => {
    expect(() => skills().withProficiency("" as Skill, ProficiencyTier.PROFICIENT)).toThrow(
      RangeError,
    );
  });
});
