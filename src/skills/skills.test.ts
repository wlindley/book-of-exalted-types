import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import {
  HalfProficiencyScope,
  ProficiencyTier,
  Skill,
  Skills,
  skill,
  skills,
  type SkillAbilityBonus,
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

  it("defaults withProficiency tier to PROFICIENT when omitted", () => {
    const trained = skills().withProficiency(Skill.STEALTH);

    expect(trained.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
  });

  it("returns the same frozen instance when defaulting an already-proficient skill", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(trained.withProficiency(Skill.STEALTH)).toBe(trained);
  });

  it("returns the same frozen instance on no-op proficiency updates", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);
    expect(trained.withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)).toBe(trained);
    expect(trained.withProficiency(Skill.ARCANA, ProficiencyTier.NONE)).toBe(trained);
  });

  it("sets proficiency for multiple standard and custom skills in declaration order", () => {
    const sailing = skill("sailing");
    const trained = skills().withProficiency(
      [Skill.STEALTH, sailing, Skill.PERCEPTION],
      ProficiencyTier.EXPERTISE,
    );

    expect(trained.proficiencies).toEqual([
      { skill: Skill.STEALTH, tier: ProficiencyTier.EXPERTISE },
      { skill: sailing, tier: ProficiencyTier.EXPERTISE },
      { skill: Skill.PERCEPTION, tier: ProficiencyTier.EXPERTISE },
    ]);
  });

  it("defaults batch withProficiency tier to PROFICIENT when omitted", () => {
    const trained = skills().withProficiency([Skill.ACROBATICS, Skill.DECEPTION]);

    expect(trained.proficiencies).toEqual([
      { skill: Skill.ACROBATICS, tier: ProficiencyTier.PROFICIENT },
      { skill: Skill.DECEPTION, tier: ProficiencyTier.PROFICIENT },
    ]);
  });

  it("updates existing entries in place and appends new skills in order for batch updates", () => {
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);
    const updated = trained.withProficiency(
      [Skill.STEALTH, Skill.HISTORY, Skill.ACROBATICS],
      ProficiencyTier.EXPERTISE,
    );

    expect(updated.proficiencies).toEqual([
      { skill: Skill.STEALTH, tier: ProficiencyTier.EXPERTISE },
      { skill: Skill.PERCEPTION, tier: ProficiencyTier.PROFICIENT },
      { skill: Skill.HISTORY, tier: ProficiencyTier.EXPERTISE },
      { skill: Skill.ACROBATICS, tier: ProficiencyTier.EXPERTISE },
    ]);
  });

  it("applies remaining changes when an earlier skill in a batch already has the target tier", () => {
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);
    const updated = trained.withProficiency(
      [Skill.STEALTH, Skill.PERCEPTION, Skill.ACROBATICS],
      ProficiencyTier.EXPERTISE,
    );

    expect(updated.proficiencies).toEqual([
      { skill: Skill.STEALTH, tier: ProficiencyTier.EXPERTISE },
      { skill: Skill.PERCEPTION, tier: ProficiencyTier.EXPERTISE },
      { skill: Skill.ACROBATICS, tier: ProficiencyTier.EXPERTISE },
    ]);
  });

  it("removes multiple proficiencies when passed an array with NONE", () => {
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
      .withProficiency(Skill.ACROBATICS, ProficiencyTier.PROFICIENT);
    const removed = trained.withProficiency(
      [Skill.STEALTH, Skill.ARCANA, Skill.ACROBATICS],
      ProficiencyTier.NONE,
    );

    expect(removed.proficiencies).toEqual([
      { skill: Skill.PERCEPTION, tier: ProficiencyTier.PROFICIENT },
    ]);
  });

  it("returns the same frozen instance when passing an empty skill array", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(trained.withProficiency([])).toBe(trained);
  });

  it("returns the same frozen instance when all skills in a batch already have the target tier", () => {
    const trained = skills().withProficiency(
      [Skill.STEALTH, Skill.PERCEPTION],
      ProficiencyTier.EXPERTISE,
    );

    expect(trained.withProficiency([Skill.STEALTH, Skill.PERCEPTION], ProficiencyTier.EXPERTISE)).toBe(
      trained,
    );
  });

  it("returns the same frozen instance when batch-removing skills that are all absent", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(trained.withProficiency([Skill.ARCANA, Skill.HISTORY], ProficiencyTier.NONE)).toBe(
      trained,
    );
  });

  it("preserves other fields across batch withProficiency updates", () => {
    const sailing = skill("sailing");
    const updated = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 })
      .withProficiency([Skill.STEALTH, Skill.PERCEPTION]);

    expect(updated.defaultAbility(sailing)).toBe(Ability.WIS);
    expect(updated.abilityBonuses).toEqual([{ skill: Skill.ARCANA, ability: Ability.WIS, min: 1 }]);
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

  it("defaults defaultHalfProficiency to NONE", () => {
    expect(skills().defaultHalfProficiency).toBe(HalfProficiencyScope.NONE);
  });

  it("sets per-skill half proficiency via ProficiencyTier.HALF", () => {
    const trained = skills().withProficiency(Skill.ATHLETICS, ProficiencyTier.HALF);

    expect(trained.proficiency(Skill.ATHLETICS)).toBe(ProficiencyTier.HALF);
  });

  it("defaults withDefaultHalfProficiency with no argument to SKILLS", () => {
    expect(skills().withDefaultHalfProficiency().defaultHalfProficiency).toBe(
      HalfProficiencyScope.SKILLS,
    );
  });

  it("applies default half proficiency to unproficient skills without downgrading higher tiers", () => {
    const bard = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
      .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS);

    expect(bard.proficiency(Skill.ATHLETICS)).toBe(ProficiencyTier.HALF);
    expect(bard.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.PROFICIENT);
    expect(bard.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.EXPERTISE);
  });

  it("returns the same frozen instance when setting defaultHalfProficiency to its current scope", () => {
    const bard = skills().withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS);

    expect(bard.withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS)).toBe(bard);
  });

  it("stores an explicit HALF entry even when defaultHalfProficiency is enabled", () => {
    const updated = skills()
      .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS)
      .withProficiency(Skill.ATHLETICS, ProficiencyTier.HALF);

    expect(updated.proficiencies).toEqual([{ skill: Skill.ATHLETICS, tier: ProficiencyTier.HALF }]);
    expect(updated.withDefaultHalfProficiency(HalfProficiencyScope.NONE).proficiency(Skill.ATHLETICS)).toBe(
      ProficiencyTier.HALF,
    );
  });

  it("falls back to HALF when clearing an explicit proficiency under defaultHalfProficiency", () => {
    const bard = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS);
    const cleared = bard.withProficiency(Skill.STEALTH, ProficiencyTier.NONE);

    expect(cleared.proficiencies).toEqual([]);
    expect(cleared.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.HALF);
  });

  it("reverts unproficient skills to NONE when disabling defaultHalfProficiency", () => {
    const cleared = skills()
      .withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS)
      .withDefaultHalfProficiency(HalfProficiencyScope.NONE);

    expect(cleared.proficiency(Skill.ATHLETICS)).toBe(ProficiencyTier.NONE);
  });

  it("preserves defaultHalfProficiency across withCustomSkill updates", () => {
    const updated = skills()
      .withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS)
      .withCustomSkill(skill("sailing"), Ability.WIS);

    expect(updated.defaultHalfProficiency).toBe(HalfProficiencyScope.ALL_CHECKS);
  });

  it("records additional ability bonuses in insertion order with optional min and source", () => {
    const updated = skills()
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1, source: "Thaumaturge" })
      .withAbilityBonus(Skill.PERSUASION, Ability.WIS);

    expect(updated.abilityBonuses).toEqual([
      { skill: Skill.ARCANA, ability: Ability.WIS, min: 1, source: "Thaumaturge" },
      { skill: Skill.PERSUASION, ability: Ability.WIS },
    ]);
  });

  it("deeply freezes abilityBonuses entries", () => {
    const updated = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS);

    expect(Object.isFrozen(updated.abilityBonuses)).toBe(true);
    expect(Object.isFrozen(updated.abilityBonuses[0])).toBe(true);
  });

  it("normalizes negative zero min in abilityBonuses", () => {
    const updated = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: -0 });

    expect(Object.is(updated.abilityBonuses[0]?.min, 0)).toBe(true);
  });

  it("preserves abilityBonuses across withProficiency updates", () => {
    const updated = skills()
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 })
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);

    expect(updated.abilityBonuses).toEqual([{ skill: Skill.ARCANA, ability: Ability.WIS, min: 1 }]);
  });

  it("preserves proficiencies across withAbilityBonus updates", () => {
    const updated = skills()
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.EXPERTISE)
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 });

    expect(updated.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.EXPERTISE);
  });

  it("uses only min and source from options when a SkillAbilityBonus is passed to withAbilityBonus", () => {
    const template: SkillAbilityBonus = {
      skill: Skill.RELIGION,
      ability: Ability.CHA,
      min: 2,
      source: "Thaumaturge",
    };
    const updated = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, template);

    expect(updated.abilityBonuses).toStrictEqual([
      { skill: Skill.ARCANA, ability: Ability.WIS, min: 2, source: "Thaumaturge" },
    ]);
  });

  it("adds a flat bonus with plus", () => {
    const updated = skills().plus(Skill.STEALTH, 2, "Boots");

    expect(updated.flatBonuses).toStrictEqual([
      { skill: Skill.STEALTH, value: 2, source: "Boots" },
    ]);
  });

  it("negates a flat penalty with minus", () => {
    const updated = skills().minus(Skill.ATHLETICS, 3, "Encumbered");

    expect(updated.flatBonuses).toStrictEqual([
      { skill: Skill.ATHLETICS, value: -3, source: "Encumbered" },
    ]);
  });

  it("negates negative values passed to minus into positive flat bonuses", () => {
    const updated = skills().minus(Skill.STEALTH, -3);

    expect(updated.flatBonuses).toStrictEqual([{ skill: Skill.STEALTH, value: 3 }]);
  });

  it("deeply freezes flatBonuses entries", () => {
    const updated = skills().plus(Skill.STEALTH, 2);

    expect(Object.isFrozen(updated.flatBonuses)).toBe(true);
    expect(Object.isFrozen(updated.flatBonuses[0])).toBe(true);
  });

  it("returns the same frozen instance when plus receives zero", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(trained.plus(Skill.STEALTH, 0, "No-op")).toBe(trained);
  });

  it("returns the same frozen instance when minus receives zero", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(trained.minus(Skill.STEALTH, 0, "No-op")).toBe(trained);
  });

  it("strips zero-value flatBonuses passed to the Skills constructor", () => {
    const initialized = new Skills({
      flatBonuses: [{ skill: Skill.STEALTH, value: -0, source: "Zero" }],
    });

    expect(initialized.flatBonuses).toEqual([]);
  });

  it("preserves flatBonuses across withProficiency updates", () => {
    const updated = skills()
      .plus(Skill.STEALTH, 2)
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT);

    expect(updated.flatBonuses).toStrictEqual([{ skill: Skill.STEALTH, value: 2 }]);
  });

  it("preserves proficiencies and abilityBonuses across plus updates", () => {
    const updated = skills()
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 })
      .plus(Skill.STEALTH, 2);

    expect(updated.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.PROFICIENT);
    expect(updated.abilityBonuses).toEqual([{ skill: Skill.ARCANA, ability: Ability.WIS, min: 1 }]);
  });

  it("preserves proficiencies and abilityBonuses across minus updates", () => {
    const updated = skills()
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 })
      .minus(Skill.STEALTH, 2);

    expect(updated.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.PROFICIENT);
    expect(updated.abilityBonuses).toEqual([{ skill: Skill.ARCANA, ability: Ability.WIS, min: 1 }]);
  });

  it("records a skill advantage source with optional source label", () => {
    const updated = skills()
      .withAdvantage(Skill.STEALTH, "Boots of Elvenkind")
      .withAdvantage(Skill.PERCEPTION);

    expect(updated.advantageSources).toStrictEqual([
      { skill: Skill.STEALTH, source: "Boots of Elvenkind" },
      { skill: Skill.PERCEPTION },
    ]);
  });

  it("records a skill disadvantage source with optional source label", () => {
    const updated = skills()
      .withDisadvantage(Skill.STEALTH, "Plate Armor")
      .withDisadvantage(Skill.ATHLETICS);

    expect(updated.disadvantageSources).toStrictEqual([
      { skill: Skill.STEALTH, source: "Plate Armor" },
      { skill: Skill.ATHLETICS },
    ]);
  });

  it("deeply freezes advantageSources entries", () => {
    const updated = skills().withAdvantage(Skill.STEALTH, "Boots of Elvenkind");

    expect(Object.isFrozen(updated.advantageSources)).toBe(true);
    expect(Object.isFrozen(updated.advantageSources[0])).toBe(true);
  });

  it("deeply freezes disadvantageSources entries", () => {
    const updated = skills().withDisadvantage(Skill.STEALTH, "Plate Armor");

    expect(Object.isFrozen(updated.disadvantageSources)).toBe(true);
    expect(Object.isFrozen(updated.disadvantageSources[0])).toBe(true);
  });

  it("preserves advantageSources and disadvantageSources across withProficiency updates", () => {
    const updated = skills()
      .withAdvantage(Skill.PERCEPTION, "Keen Sight")
      .withDisadvantage(Skill.STEALTH, "Heavy Armor")
      .withProficiency(Skill.ARCANA, ProficiencyTier.PROFICIENT);

    expect(updated.advantageSources).toStrictEqual([
      { skill: Skill.PERCEPTION, source: "Keen Sight" },
    ]);
    expect(updated.disadvantageSources).toStrictEqual([
      { skill: Skill.STEALTH, source: "Heavy Armor" },
    ]);
  });

  it("preserves proficiencies and flatBonuses across withAdvantage updates", () => {
    const updated = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .plus(Skill.STEALTH, 2)
      .withAdvantage(Skill.PERCEPTION, "Keen Sight");

    expect(updated.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
    expect(updated.flatBonuses).toStrictEqual([{ skill: Skill.STEALTH, value: 2 }]);
  });

  it("preserves proficiencies and flatBonuses across withDisadvantage updates", () => {
    const updated = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .plus(Skill.STEALTH, 2)
      .withDisadvantage(Skill.STEALTH, "Heavy Armor");

    expect(updated.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
    expect(updated.flatBonuses).toStrictEqual([{ skill: Skill.STEALTH, value: 2 }]);
  });

  it("records per-skill floors with optional source label", () => {
    const updated = skills()
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue")
      .withFloor(Skill.DECEPTION, 10);

    expect(updated.floors).toStrictEqual([
      { skill: Skill.PERSUASION, minValue: 10, source: "Silver Tongue" },
      { skill: Skill.DECEPTION, minValue: 10 },
    ]);
  });

  it("accepts inclusive minValue bounds 1 and 20 in withFloor", () => {
    const updated = skills().withFloor(Skill.STEALTH, 1).withFloor(Skill.PERCEPTION, 20);

    expect(updated.floors).toStrictEqual([
      { skill: Skill.STEALTH, minValue: 1 },
      { skill: Skill.PERCEPTION, minValue: 20 },
    ]);
  });

  it("deeply freezes floors entries", () => {
    const updated = skills().withFloor(Skill.PERSUASION, 10, "Silver Tongue");

    expect(Object.isFrozen(updated.floors)).toBe(true);
    expect(Object.isFrozen(updated.floors[0])).toBe(true);
  });

  it("preserves floors across withProficiency updates", () => {
    const updated = skills()
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue")
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(updated.floors).toStrictEqual([
      { skill: Skill.PERSUASION, minValue: 10, source: "Silver Tongue" },
    ]);
  });

  it("preserves proficiencies and advantageSources across withFloor updates", () => {
    const updated = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withAdvantage(Skill.STEALTH, "Boots")
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue");

    expect(updated.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.EXPERTISE);
    expect(updated.advantageSources).toStrictEqual([{ skill: Skill.STEALTH, source: "Boots" }]);
  });

  it("records proficient floors with optional source label", () => {
    const updated = skills()
      .withProficientFloor(10, "Reliable Talent")
      .withProficientFloor(12);

    expect(updated.proficientFloors).toStrictEqual([
      { minValue: 10, source: "Reliable Talent" },
      { minValue: 12 },
    ]);
  });

  it("accepts inclusive minValue bounds 1 and 20 in withProficientFloor", () => {
    const updated = skills().withProficientFloor(1).withProficientFloor(20);

    expect(updated.proficientFloors).toStrictEqual([{ minValue: 1 }, { minValue: 20 }]);
  });

  it("deeply freezes proficientFloors entries", () => {
    const updated = skills().withProficientFloor(10, "Reliable Talent");

    expect(Object.isFrozen(updated.proficientFloors)).toBe(true);
    expect(Object.isFrozen(updated.proficientFloors[0])).toBe(true);
  });

  it("preserves proficientFloors across withProficiency updates", () => {
    const updated = skills()
      .withProficientFloor(10, "Reliable Talent")
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);

    expect(updated.proficientFloors).toStrictEqual([
      { minValue: 10, source: "Reliable Talent" },
    ]);
  });

  it("preserves proficiencies and floors across withProficientFloor updates", () => {
    const updated = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue")
      .withProficientFloor(10, "Reliable Talent");

    expect(updated.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.EXPERTISE);
    expect(updated.floors).toStrictEqual([
      { skill: Skill.PERSUASION, minValue: 10, source: "Silver Tongue" },
    ]);
  });

  it("round-trips all Skills fields cleanly through JSON", () => {
    const original = skills()
      .withCustomSkill(skill("sailing"), Ability.WIS)
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficiency(skill("toString"), ProficiencyTier.PROFICIENT)
      .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS)
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1, source: "Thaumaturge" })
      .plus(Skill.STEALTH, 2, "Gloves")
      .withAdvantage(Skill.PERCEPTION, "Keen Sight")
      .withDisadvantage(Skill.STEALTH, "Heavy Armor")
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue")
      .withProficientFloor(10, "Reliable Talent");
    const parsed = JSON.parse(JSON.stringify(original)) as SkillsInit;
    expect(parsed).toEqual({
      proficiencies: [
        { skill: "stealth", tier: "expertise" },
        { skill: "tostring", tier: "proficient" },
      ],
      customSkills: [{ skill: "sailing", defaultAbility: "wisdom" }],
      defaultHalfProficiency: "skills",
      abilityBonuses: [{ skill: "arcana", ability: "wisdom", min: 1, source: "Thaumaturge" }],
      flatBonuses: [{ skill: "stealth", value: 2, source: "Gloves" }],
      advantageSources: [{ skill: "perception", source: "Keen Sight" }],
      disadvantageSources: [{ skill: "stealth", source: "Heavy Armor" }],
      floors: [{ skill: "persuasion", minValue: 10, source: "Silver Tongue" }],
      proficientFloors: [{ minValue: 10, source: "Reliable Talent" }],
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

  it("throws RangeError when withProficiency receives null tier", () => {
    expect(() =>
      skills().withProficiency(Skill.STEALTH, null as unknown as ProficiencyTier),
    ).toThrow(RangeError);
  });

  it("throws RangeError on unknown runtime HalfProficiencyScope", () => {
    expect(() =>
      skills().withDefaultHalfProficiency("everything" as HalfProficiencyScope),
    ).toThrow(RangeError);
  });

  it("throws RangeError when Skills constructor receives null defaultHalfProficiency", () => {
    expect(() =>
      new Skills({ defaultHalfProficiency: null as unknown as HalfProficiencyScope }),
    ).toThrow(RangeError);
  });

  it("throws TypeError when Skills constructor receives null proficiencies", () => {
    expect(() =>
      new Skills({ proficiencies: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when Skills constructor receives null customSkills", () => {
    expect(() =>
      new Skills({ customSkills: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when Skills constructor receives null abilityBonuses", () => {
    expect(() =>
      new Skills({ abilityBonuses: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when Skills constructor receives null flatBonuses", () => {
    expect(() =>
      new Skills({ flatBonuses: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when Skills constructor receives null advantageSources", () => {
    expect(() =>
      new Skills({ advantageSources: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when Skills constructor receives null disadvantageSources", () => {
    expect(() =>
      new Skills({ disadvantageSources: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when Skills constructor receives null floors", () => {
    expect(() =>
      new Skills({ floors: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when Skills constructor receives null proficientFloors", () => {
    expect(() =>
      new Skills({ proficientFloors: null as unknown as readonly never[] }),
    ).toThrow(TypeError);
  });

  it("throws RangeError when withAbilityBonus receives an unknown runtime ability", () => {
    expect(() => skills().withAbilityBonus(Skill.ARCANA, "luck" as Ability)).toThrow(RangeError);
  });

  it("throws RangeError when withAbilityBonus receives a non-integer min", () => {
    expect(() => skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1.5 })).toThrow(
      RangeError,
    );
  });

  it("throws RangeError when plus receives a non-integer value", () => {
    expect(() => skills().plus(Skill.STEALTH, 1.5)).toThrow(RangeError);
  });

  it("throws RangeError when minus receives a non-integer value", () => {
    expect(() => skills().minus(Skill.STEALTH, Number.NaN)).toThrow(RangeError);
  });

  it("throws RangeError when plus receives an empty skill name even with zero value", () => {
    expect(() => skills().plus("" as Skill, 0)).toThrow(RangeError);
  });

  it("throws RangeError when withAdvantage receives an empty skill name", () => {
    expect(() => skills().withAdvantage("" as Skill)).toThrow(RangeError);
  });

  it("throws RangeError when withDisadvantage receives an empty skill name", () => {
    expect(() => skills().withDisadvantage("" as Skill)).toThrow(RangeError);
  });

  it("throws RangeError when withFloor receives an empty skill name", () => {
    expect(() => skills().withFloor("" as Skill, 10)).toThrow(RangeError);
  });

  it("throws RangeError when withFloor receives minValue below 1", () => {
    expect(() => skills().withFloor(Skill.PERSUASION, 0)).toThrow(RangeError);
  });

  it("throws RangeError when withFloor receives minValue above 20", () => {
    expect(() => skills().withFloor(Skill.PERSUASION, 21)).toThrow(RangeError);
  });

  it("throws RangeError when withFloor receives a non-integer minValue", () => {
    expect(() => skills().withFloor(Skill.PERSUASION, 10.5)).toThrow(RangeError);
  });

  it("throws RangeError when withProficientFloor receives minValue below 1", () => {
    expect(() => skills().withProficientFloor(0)).toThrow(RangeError);
  });

  it("throws RangeError when withProficientFloor receives minValue above 20", () => {
    expect(() => skills().withProficientFloor(21)).toThrow(RangeError);
  });

  it("throws RangeError when withProficientFloor receives a non-integer minValue", () => {
    expect(() => skills().withProficientFloor(10.5)).toThrow(RangeError);
  });

  it("throws RangeError on empty skill name", () => {
    expect(() => skills().withProficiency("" as Skill, ProficiencyTier.PROFICIENT)).toThrow(
      RangeError,
    );
  });

  it("throws RangeError on duplicate skills in a batch withProficiency call", () => {
    expect(() =>
      skills().withProficiency([Skill.STEALTH, " Stealth " as Skill], ProficiencyTier.PROFICIENT),
    ).toThrow(RangeError);
  });

  it("throws RangeError on invalid tier even when batch withProficiency receives an empty array", () => {
    expect(() => skills().withProficiency([], "master" as ProficiencyTier)).toThrow(RangeError);
  });

  it("throws RangeError when batch withProficiency contains an empty skill name", () => {
    expect(() => skills().withProficiency([Skill.STEALTH, "" as Skill])).toThrow(RangeError);
  });

  it("throws TypeError when batch withProficiency contains a sparse array hole", () => {
    const sparse = new Array<Skill>(2);
    sparse[1] = Skill.STEALTH;
    expect(() => skills().withProficiency(sparse)).toThrow(TypeError);
  });
});
