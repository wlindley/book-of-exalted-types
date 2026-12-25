import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import {
  ProficiencyTier,
  Skill,
  Skills,
  skill,
  skills,
  type SkillsInit,
} from "./index.js";

describe("Skills", () => {
  it("defaults unconfigured skills to NONE", () => {
    expect(skills().proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
  });

  it("deeply freezes Skills and its proficiency entries", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(Object.isFrozen(trained)).toBe(true);
    expect(Object.isFrozen(trained.proficiencies)).toBe(true);
    expect(Object.isFrozen(trained.proficiencies[0])).toBe(true);
  });

  it("sets proficiency for standard and custom skills", () => {
    const sailing = skill("sailing");
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficiency(sailing, ProficiencyTier.EXPERTISE);

    expect(trained.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
    expect(trained.proficiency(sailing)).toBe(ProficiencyTier.EXPERTISE);
  });

  it("upgrades an existing proficiency tier while preserving entry order", () => {
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);
    const upgraded = trained.withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE);

    expect(upgraded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.EXPERTISE);
    expect(upgraded.proficiencies.map((e) => e.skill)).toEqual([Skill.STEALTH, Skill.PERCEPTION]);
  });

  it("downgrades an existing proficiency tier while preserving entry order", () => {
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);
    const downgraded = trained.withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(downgraded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
    expect(downgraded.proficiencies.map((e) => e.skill)).toEqual([Skill.STEALTH, Skill.PERCEPTION]);
  });

  it("removes a proficiency entry when set back to NONE", () => {
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.EXPERTISE);
    const removed = trained.withProficiency(Skill.STEALTH, ProficiencyTier.NONE);

    expect(removed.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
    expect(removed.proficiencies).toEqual([
      { skill: Skill.PERCEPTION, tier: ProficiencyTier.EXPERTISE },
    ]);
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

  it("returns SRD default ability for standard skills", () => {
    expect(skills().defaultAbility(Skill.STEALTH)).toBe(Ability.DEX);
  });

  it("returns undefined default ability for unregistered custom skills", () => {
    expect(skills().defaultAbility(skill("sailing"))).toBeUndefined();
  });

  it("registers a custom skill's default ability", () => {
    const sailing = skill("Sailing");
    const registered = skills().withCustomSkill(sailing, Ability.WIS);

    expect(registered.defaultAbility(sailing)).toBe(Ability.WIS);
  });

  it("deeply freezes registered customSkills entries", () => {
    const registered = skills().withCustomSkill(skill("sailing"), Ability.WIS);

    expect(Object.isFrozen(registered)).toBe(true);
    expect(Object.isFrozen(registered.customSkills)).toBe(true);
    expect(Object.isFrozen(registered.customSkills[0])).toBe(true);
  });

  it("updates an existing custom skill default ability in place while preserving entry order", () => {
    const sailing = skill("sailing");
    const streetwise = skill("streetwise");
    const updated = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withCustomSkill(streetwise, Ability.CHA)
      .withCustomSkill(sailing, Ability.INT);

    expect(updated.defaultAbility(sailing)).toBe(Ability.INT);
    expect(updated.customSkills.map((e) => e.skill)).toEqual([sailing, streetwise]);
  });

  it("returns the same frozen instance when re-registering the same custom skill ability", () => {
    const sailing = skill("sailing");
    const registered = skills().withCustomSkill(sailing, Ability.WIS);

    expect(registered.withCustomSkill(sailing, Ability.WIS)).toBe(registered);
  });

  it("preserves proficiencies across withCustomSkill updates", () => {
    const updated = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withCustomSkill(skill("sailing"), Ability.WIS);

    expect(updated.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.EXPERTISE);
  });

  it("preserves customSkills across withProficiency updates", () => {
    const sailing = skill("sailing");
    const updated = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(updated.defaultAbility(sailing)).toBe(Ability.WIS);
  });

  it("round-trips proficiencies and customSkills cleanly through JSON serialization", () => {
    const original = skills()
      .withCustomSkill(skill("sailing"), Ability.WIS)
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(skill("toString"), ProficiencyTier.PROFICIENT);
    const parsed = JSON.parse(JSON.stringify(original)) as SkillsInit;
    expect(parsed).toEqual({
      proficiencies: [
        { skill: "stealth", tier: "expertise" },
        { skill: "tostring", tier: "proficient" },
      ],
      customSkills: [{ skill: "sailing", defaultAbility: "wisdom" }],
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

  it("throws RangeError on duplicate customSkills in constructor", () => {
    expect(() =>
      new Skills({
        customSkills: [
          { skill: skill("sailing"), defaultAbility: Ability.WIS },
          { skill: " Sailing " as Skill, defaultAbility: Ability.INT },
        ],
      }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when registering a standard skill via withCustomSkill", () => {
    expect(() => skills().withCustomSkill(Skill.STEALTH, Ability.STR)).toThrow(RangeError);
  });

  it("throws RangeError when registering a custom skill with an unknown runtime ability", () => {
    expect(() => skills().withCustomSkill(skill("sailing"), "luck" as Ability)).toThrow(RangeError);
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
