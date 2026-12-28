import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver } from "../d20-test/index.js";
import { abilityCheckProfile, abilityScores } from "../testing/ability-check.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  AbilityCheckProfile,
  HalfProficiencyScope,
  ProficiencyTier,
  RawAbilityCheck,
  Skill,
  SkillCheck,
  abilityCheck,
  skill,
  skillCheck,
  skills,
  type AbilityCheckContext,
  type ToolProficiency,
} from "./index.js";

function resolver(rolls: readonly number[]): D20TestResolver<AbilityCheckContext> {
  return new D20TestResolver<AbilityCheckContext>(sequenceRng(rolls));
}

describe("AbilityCheck prompts", () => {
  it("freezes RawAbilityCheck and SkillCheck prompts", () => {
    const raw = abilityCheck(Ability.INT);
    const check = skillCheck(Skill.STEALTH);

    expect(raw).toBeInstanceOf(RawAbilityCheck);
    expect(check).toBeInstanceOf(SkillCheck);
    expect(Object.isFrozen(raw)).toBe(true);
    expect(Object.isFrozen(check)).toBe(true);
  });

  it("leaves SkillCheck.ability undefined when no override is passed", () => {
    expect(skillCheck(Skill.STEALTH).ability).toBeUndefined();
  });

  it("stores an explicit ability override on SkillCheck", () => {
    expect(skillCheck(Skill.STEALTH, Ability.STR).ability).toBe(Ability.STR);
  });

  it("normalizes skill names on SkillCheck", () => {
    expect(skillCheck(skill("  Sailing \t"), Ability.WIS).skill).toBe("sailing");
  });

  it("records a labeled toolProficiency on RawAbilityCheck", () => {
    const check = abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools");

    expect(check.toolProficiency).toStrictEqual({ source: "Thieves' Tools" });
  });

  it("records an unlabeled toolProficiency on RawAbilityCheck", () => {
    const check = abilityCheck(Ability.DEX).withToolProficiency();

    expect(check.toolProficiency).toStrictEqual({});
  });

  it("replaces an existing toolProficiency source on RawAbilityCheck", () => {
    const original = abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools");
    const updated = original.withToolProficiency("Disguise Kit");

    expect(updated.toolProficiency).toStrictEqual({ source: "Disguise Kit" });
  });

  it("returns the same frozen RawAbilityCheck instance when withToolProficiency is unchanged", () => {
    const original = abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools");

    expect(original.withToolProficiency("Thieves' Tools")).toBe(original);
  });

  it("freezes toolProficiency on RawAbilityCheck", () => {
    const check = abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools");

    expect(Object.isFrozen(check.toolProficiency)).toBe(true);
  });

  it("records a labeled toolProficiency on SkillCheck", () => {
    const check = skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools");

    expect(check.toolProficiency).toStrictEqual({ source: "Thieves' Tools" });
  });

  it("records an unlabeled toolProficiency on SkillCheck", () => {
    const check = skillCheck(Skill.INVESTIGATION).withToolProficiency();

    expect(check.toolProficiency).toStrictEqual({});
  });

  it("preserves ability override when setting toolProficiency on SkillCheck", () => {
    const check = skillCheck(Skill.INVESTIGATION, Ability.STR).withToolProficiency(
      "Thieves' Tools",
    );

    expect(check.ability).toBe(Ability.STR);
    expect(check.toolProficiency).toStrictEqual({ source: "Thieves' Tools" });
  });

  it("replaces an existing toolProficiency source on SkillCheck", () => {
    const original = skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools");
    const updated = original.withToolProficiency("Disguise Kit");

    expect(updated.toolProficiency).toStrictEqual({ source: "Disguise Kit" });
  });

  it("returns the same frozen SkillCheck instance when withToolProficiency is unchanged", () => {
    const original = skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools");

    expect(original.withToolProficiency("Thieves' Tools")).toBe(original);
  });

  it("freezes toolProficiency on SkillCheck", () => {
    const check = skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools");

    expect(Object.isFrozen(check.toolProficiency)).toBe(true);
  });

  it("serializes RawAbilityCheck cleanly to JSON", () => {
    expect(JSON.parse(JSON.stringify(abilityCheck(Ability.INT)))).toEqual({
      kind: "ability",
      ability: "intelligence",
    });
  });

  it("round-trips RawAbilityCheck with labeled toolProficiency cleanly through JSON", () => {
    const original = abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools");
    const parsed = JSON.parse(JSON.stringify(original)) as {
      kind: "ability";
      ability: Ability;
      toolProficiency: ToolProficiency;
    };

    expect(parsed).toEqual({
      kind: "ability",
      ability: "dexterity",
      toolProficiency: { source: "Thieves' Tools" },
    });
    expect(new RawAbilityCheck(parsed.ability, parsed.toolProficiency)).toEqual(original);
  });

  it("round-trips RawAbilityCheck with unlabeled toolProficiency cleanly through JSON", () => {
    const original = abilityCheck(Ability.DEX).withToolProficiency();
    const parsed = JSON.parse(JSON.stringify(original)) as {
      kind: "ability";
      ability: Ability;
      toolProficiency: ToolProficiency;
    };

    expect(parsed).toEqual({
      kind: "ability",
      ability: "dexterity",
      toolProficiency: {},
    });
    expect(new RawAbilityCheck(parsed.ability, parsed.toolProficiency)).toEqual(original);
  });

  it("serializes SkillCheck cleanly to JSON", () => {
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

  it("round-trips SkillCheck with labeled toolProficiency cleanly through JSON", () => {
    const original = skillCheck(Skill.INVESTIGATION, Ability.STR).withToolProficiency(
      "Thieves' Tools",
    );
    const parsed = JSON.parse(JSON.stringify(original)) as {
      kind: "skill";
      skill: Skill;
      ability: Ability;
      toolProficiency: ToolProficiency;
    };

    expect(parsed).toEqual({
      kind: "skill",
      skill: "investigation",
      ability: "strength",
      toolProficiency: { source: "Thieves' Tools" },
    });
    expect(new SkillCheck(parsed.skill, parsed.ability, parsed.toolProficiency)).toEqual(original);
  });

  it("round-trips SkillCheck with unlabeled toolProficiency cleanly through JSON", () => {
    const original = skillCheck(Skill.INVESTIGATION).withToolProficiency();
    const parsed = JSON.parse(JSON.stringify(original)) as {
      kind: "skill";
      skill: Skill;
      toolProficiency: ToolProficiency;
    };

    expect(parsed).toEqual({
      kind: "skill",
      skill: "investigation",
      toolProficiency: {},
    });
    expect(new SkillCheck(parsed.skill, undefined, parsed.toolProficiency)).toEqual(original);
  });

  it("throws RangeError when abilityCheck receives an unknown runtime ability", () => {
    expect(() => abilityCheck("luck" as Ability)).toThrow(RangeError);
  });

  it("throws RangeError when skillCheck receives an unknown runtime ability", () => {
    expect(() => skillCheck(Skill.STEALTH, "toString" as Ability)).toThrow(RangeError);
  });

  it("throws RangeError when skillCheck receives an empty skill name", () => {
    expect(() => skillCheck("" as Skill)).toThrow(RangeError);
  });

  it("throws TypeError when RawAbilityCheck receives null toolProficiency", () => {
    expect(() => new RawAbilityCheck(Ability.DEX, null as unknown as ToolProficiency)).toThrow(
      TypeError,
    );
  });

  it("throws TypeError when RawAbilityCheck receives a non-object toolProficiency", () => {
    expect(
      () => new RawAbilityCheck(Ability.DEX, "Thieves' Tools" as unknown as ToolProficiency),
    ).toThrow(TypeError);
  });

  it("throws TypeError when RawAbilityCheck receives an array toolProficiency", () => {
    expect(() => new RawAbilityCheck(Ability.DEX, [] as unknown as ToolProficiency)).toThrow(
      TypeError,
    );
  });

  it("throws TypeError when SkillCheck receives null toolProficiency", () => {
    expect(
      () => new SkillCheck(Skill.INVESTIGATION, undefined, null as unknown as ToolProficiency),
    ).toThrow(TypeError);
  });

  it("throws TypeError when SkillCheck receives a non-object toolProficiency", () => {
    expect(
      () =>
        new SkillCheck(
          Skill.INVESTIGATION,
          undefined,
          "Thieves' Tools" as unknown as ToolProficiency,
        ),
    ).toThrow(TypeError);
  });

  it("throws TypeError when SkillCheck receives an array toolProficiency", () => {
    expect(
      () => new SkillCheck(Skill.INVESTIGATION, undefined, [] as unknown as ToolProficiency),
    ).toThrow(TypeError);
  });
});

describe("AbilityCheckProfile", () => {
  it("resolves a raw ability check asynchronously with frozen context omitting skill", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 16 }, pb: 3 });
    const result = await resolver([11]).resolve(profile.d20Test(abilityCheck(Ability.DEX)));

    expect(result.total).toBe(14);
    expect(Object.isFrozen(result.context)).toBe(true);
    expect("skill" in result.context).toBe(false);
    expect(result.context).toEqual({
      kind: "ability-check",
      ability: Ability.DEX,
      proficiencyTier: ProficiencyTier.NONE,
    });
  });

  it("resolves an unproficient skill check using its default ability", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14 }, pb: 4 });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.PERCEPTION)));

    expect(result.total).toBe(12);
    expect(result.context).toEqual({
      kind: "ability-check",
      ability: Ability.WIS,
      skill: Skill.PERCEPTION,
      proficiencyTier: ProficiencyTier.NONE,
    });
  });

  it("adds proficiency bonus on a proficient skill check", async () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 18 }, pb: 4, skills: trained });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.STEALTH)));

    expect(result.total).toBe(18);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.PROFICIENT);
  });

  it("doubles proficiency bonus on an expertise skill check", async () => {
    const expert = skills().withProficiency(Skill.HISTORY, ProficiencyTier.EXPERTISE);
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 18 }, pb: 4, skills: expert });
    const result = await resolver([5]).resolve(profile.d20Test(skillCheck(Skill.HISTORY)));

    expect(result.total).toBe(17);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.EXPERTISE);
  });

  it("applies negative ability modifiers to skill checks", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 8 }, pb: 2 });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.ARCANA)));

    expect(result.total).toBe(9);
  });

  it("omits zero ability and proficiency modifiers from D20Test", () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ pb: 0, skills: trained });

    expect(profile.d20Test(skillCheck(Skill.STEALTH)).modifiers).toEqual([]);
  });

  it("overrides a skill check's default ability directly", async () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 18 }, pb: 3, skills: trained });
    const result = await resolver([8]).resolve(profile.d20Test(skillCheck(Skill.STEALTH, Ability.STR)));

    expect(result.total).toBe(15);
    expect(result.context.ability).toBe(Ability.STR);
  });

  it("resolves a custom skill check with an explicit ability", async () => {
    const sailing = skill("sailing");
    const trained = skills().withProficiency(sailing, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14 }, pb: 2, skills: trained });
    const result = await resolver([9]).resolve(profile.d20Test(skillCheck(sailing, Ability.WIS)));

    expect(result.total).toBe(13);
    expect(result.context.skill).toBe(sailing);
  });

  it("resolves a registered custom skill using its registered default ability", async () => {
    const sailing = skill("sailing");
    const trained = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withProficiency(sailing, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 16 }, pb: 2, skills: trained });
    const result = await resolver([9]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(14);
    expect(result.context.ability).toBe(Ability.WIS);
    expect(result.context.skill).toBe(sailing);
  });

  it("overrides a registered custom skill's default ability directly", async () => {
    const sailing = skill("sailing");
    const trained = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withProficiency(sailing, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 18 }, pb: 2, skills: trained });
    const result = await resolver([9]).resolve(profile.d20Test(skillCheck(sailing, Ability.STR)));

    expect(result.total).toBe(15);
    expect(result.context.ability).toBe(Ability.STR);
  });

  it("throws RangeError when resolving an unregistered custom skill without an ability", () => {
    const profile = abilityCheckProfile({ pb: 2 });

    expect(() => profile.d20Test(skillCheck(skill("sailing")))).toThrow(RangeError);
  });

  it("adds rounded-down half proficiency bonus for a per-skill HALF tier", async () => {
    const trained = skills().withProficiency(Skill.ATHLETICS, ProficiencyTier.HALF);
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 14 }, pb: 3, skills: trained });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.ATHLETICS)));

    expect(result.total).toBe(13);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.HALF);
  });

  it("applies HalfProficiencyScope.SKILLS to unproficient skill checks", async () => {
    const bard = skills().withDefaultHalfProficiency(HalfProficiencyScope.SKILLS);
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 5, skills: bard });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.STEALTH)));

    expect(result.total).toBe(14);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.HALF);
  });

  it("applies HalfProficiencyScope.SKILLS to unproficient custom skill checks", async () => {
    const sailing = skill("sailing");
    const bard = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS);
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14 }, pb: 5, skills: bard });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(14);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.HALF);
  });

  it("does not apply HalfProficiencyScope.SKILLS to raw ability checks", async () => {
    const bard = skills().withDefaultHalfProficiency(HalfProficiencyScope.SKILLS);
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 5, skills: bard });
    const result = await resolver([10]).resolve(profile.d20Test(abilityCheck(Ability.DEX)));

    expect(result.total).toBe(12);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.NONE);
  });

  it("applies HalfProficiencyScope.ALL_CHECKS to unproficient skill checks", async () => {
    const generalist = skills().withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS);
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 5, skills: generalist });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.STEALTH)));

    expect(result.total).toBe(14);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.HALF);
  });

  it("applies HalfProficiencyScope.ALL_CHECKS to raw ability checks", async () => {
    const generalist = skills().withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS);
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 5, skills: generalist });
    const result = await resolver([10]).resolve(profile.d20Test(abilityCheck(Ability.DEX)));

    expect(result.total).toBe(14);
    expect(result.context.proficiencyTier).toBe(ProficiencyTier.HALF);
  });

  it("omits zero half proficiency bonus when proficiency bonus is 1", () => {
    const trained = skills().withProficiency(Skill.ATHLETICS, ProficiencyTier.HALF);
    const profile = abilityCheckProfile({ pb: 1, skills: trained });

    expect(profile.d20Test(skillCheck(Skill.ATHLETICS)).modifiers).toEqual([]);
  });

  it("adds an additional ability modifier to a matching skill check", async () => {
    const cleric = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, { source: "Thaumaturge" });
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 14, [Ability.WIS]: 16 }, pb: 2, skills: cleric });
    const test = profile.d20Test(skillCheck(Skill.ARCANA));
    const result = await resolver([10]).resolve(test);

    expect(result.total).toBe(15);
    expect(test.modifiers.map((m) => m.source)).toEqual([Ability.INT, "Thaumaturge"]);
  });

  it("clamps an additional ability modifier to its minimum", async () => {
    const cleric = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 });
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 12, [Ability.WIS]: 8 }, pb: 2, skills: cleric });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.ARCANA)));

    expect(result.total).toBe(12);
  });

  it("applies a negative additional ability modifier when no minimum is set", async () => {
    const courtier = skills().withAbilityBonus(Skill.PERSUASION, Ability.WIS);
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 8, [Ability.CHA]: 14 }, pb: 2, skills: courtier });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.PERSUASION)));

    expect(result.total).toBe(11);
  });

  it("omits a zero additional ability modifier when no minimum is set", () => {
    const courtier = skills().withAbilityBonus(Skill.PERSUASION, Ability.WIS);
    const profile = abilityCheckProfile({ pb: 2, skills: courtier });

    expect(profile.d20Test(skillCheck(Skill.PERSUASION)).modifiers).toEqual([]);
  });

  it("stacks multiple ability bonuses on the same skill", async () => {
    const scholar = skills()
      .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 })
      .withAbilityBonus(Skill.ARCANA, Ability.CHA);
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14, [Ability.CHA]: 16 }, pb: 2, skills: scholar });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.ARCANA)));

    expect(result.total).toBe(15);
  });

  it("does not apply a skill ability bonus to a different skill", async () => {
    const cleric = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 });
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 18 }, pb: 2, skills: cleric });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.HISTORY)));

    expect(result.total).toBe(10);
  });

  it("defaults an additional ability modifier source to the bonus ability when omitted", () => {
    const courtier = skills().withAbilityBonus(Skill.PERSUASION, Ability.WIS);
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 16 }, pb: 2, skills: courtier });
    const test = profile.d20Test(skillCheck(Skill.PERSUASION));

    expect(test.modifiers.map((m) => m.source)).toEqual([Ability.WIS]);
  });

  it("does not cap an additional ability modifier that exceeds its minimum", async () => {
    const cleric = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 });
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 16 }, pb: 2, skills: cleric });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.ARCANA)));

    expect(result.total).toBe(13);
  });

  it("applies an additional ability modifier to a custom skill check", async () => {
    const sailing = skill("sailing");
    const navigator = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withAbilityBonus(sailing, Ability.INT, { min: 1 });
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 16, [Ability.WIS]: 14 }, pb: 2, skills: navigator });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(15);
  });

  it("does not apply skill ability bonuses to raw ability checks", async () => {
    const cleric = skills().withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1 });
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 18 }, pb: 2, skills: cleric });
    const result = await resolver([10]).resolve(profile.d20Test(abilityCheck(Ability.INT)));

    expect(result.total).toBe(10);
  });

  it("adds a flat bonus to a matching skill check", async () => {
    const equipped = skills().plus(Skill.STEALTH, 2, "Boots of Stealth");
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 2, skills: equipped });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver([10]).resolve(test);

    expect(result.total).toBe(14);
    expect(test.modifiers.map((m) => m.source)).toEqual([Ability.DEX, "Boots of Stealth"]);
  });

  it("subtracts a flat penalty from a matching skill check", async () => {
    const penalized = skills().minus(Skill.ATHLETICS, 3, "Exhausted");
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 14 }, pb: 2, skills: penalized });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.ATHLETICS)));

    expect(result.total).toBe(9);
  });

  it("stacks multiple flat bonuses on the same skill", async () => {
    const stacked = skills().plus(Skill.PERCEPTION, 2, "Goggles").plus(Skill.PERCEPTION, 1);
    const profile = abilityCheckProfile({ pb: 2, skills: stacked });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.PERCEPTION)));

    expect(result.total).toBe(13);
  });

  it("does not apply a flat skill bonus to a different skill", async () => {
    const equipped = skills().plus(Skill.STEALTH, 5);
    const profile = abilityCheckProfile({ pb: 2, skills: equipped });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.ACROBATICS)));

    expect(result.total).toBe(10);
  });

  it("applies a flat bonus to a custom skill check", async () => {
    const sailing = skill("sailing");
    const sailor = skills().withCustomSkill(sailing, Ability.WIS).plus(sailing, 3, "Compass");
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14 }, pb: 2, skills: sailor });
    const result = await resolver([10]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(15);
  });

  it("does not apply flat skill bonuses to raw ability checks", async () => {
    const equipped = skills().plus(Skill.STEALTH, 5);
    const profile = abilityCheckProfile({ pb: 2, skills: equipped });
    const result = await resolver([10]).resolve(profile.d20Test(abilityCheck(Ability.DEX)));

    expect(result.total).toBe(10);
  });

  it("grants advantage on a matching skill check", async () => {
    const cloaked = skills().withAdvantage(Skill.STEALTH, "Boots of Elvenkind");
    const profile = abilityCheckProfile({ pb: 2, skills: cloaked });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver([4, 17]).resolve(test);

    expect(test.hasAdvantage).toBe(true);
    expect(test.advantageSources).toStrictEqual([{ count: 2, source: "Boots of Elvenkind" }]);
    expect(result.total).toBe(17);
  });

  it("imposes disadvantage on a matching skill check", async () => {
    const armored = skills().withDisadvantage(Skill.STEALTH, "Plate Armor");
    const profile = abilityCheckProfile({ pb: 2, skills: armored });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver([17, 4]).resolve(test);

    expect(test.hasDisadvantage).toBe(true);
    expect(test.disadvantageSources).toStrictEqual([{ count: 2, source: "Plate Armor" }]);
    expect(result.total).toBe(4);
  });

  it("cancels matching skill advantage and disadvantage to a straight roll", async () => {
    const mixed = skills()
      .withAdvantage(Skill.STEALTH, "Boots of Elvenkind")
      .withDisadvantage(Skill.STEALTH, "Plate Armor");
    const profile = abilityCheckProfile({ pb: 2, skills: mixed });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver([11, 19]).resolve(test);

    expect(test.advantageSources).toHaveLength(1);
    expect(test.disadvantageSources).toHaveLength(1);
    expect(test.hasAdvantage).toBe(false);
    expect(test.hasDisadvantage).toBe(false);
    expect(result.slots).toHaveLength(1);
    expect(result.total).toBe(11);
  });

  it("preserves multiple advantage sources on the same skill without rolling extra dice", async () => {
    const stacked = skills()
      .withAdvantage(Skill.STEALTH, "Boots of Elvenkind")
      .withAdvantage(Skill.STEALTH, "Cloak of Elvenkind");
    const profile = abilityCheckProfile({ pb: 2, skills: stacked });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver([4, 17, 20]).resolve(test);

    expect(test.advantageSources).toStrictEqual([
      { count: 2, source: "Boots of Elvenkind" },
      { count: 2, source: "Cloak of Elvenkind" },
    ]);
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(17);
  });

  it("applies advantage to a custom skill check", async () => {
    const sailing = skill("sailing");
    const sailor = skills().withCustomSkill(sailing, Ability.WIS).withAdvantage(sailing);
    const profile = abilityCheckProfile({ pb: 2, skills: sailor });
    const result = await resolver([3, 18]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(18);
  });

  it("applies disadvantage to a custom skill check", async () => {
    const sailing = skill("sailing");
    const sailor = skills().withCustomSkill(sailing, Ability.WIS).withDisadvantage(sailing);
    const profile = abilityCheckProfile({ pb: 2, skills: sailor });
    const result = await resolver([18, 3]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(3);
  });

  it("does not apply skill advantage to a different skill", async () => {
    const cloaked = skills().withAdvantage(Skill.STEALTH, "Boots of Elvenkind");
    const profile = abilityCheckProfile({ pb: 2, skills: cloaked });
    const result = await resolver([4, 17]).resolve(profile.d20Test(skillCheck(Skill.ACROBATICS)));

    expect(result.total).toBe(4);
  });

  it("does not apply skill disadvantage to a different skill", async () => {
    const armored = skills().withDisadvantage(Skill.STEALTH, "Plate Armor");
    const profile = abilityCheckProfile({ pb: 2, skills: armored });
    const result = await resolver([17, 4]).resolve(profile.d20Test(skillCheck(Skill.ACROBATICS)));

    expect(result.total).toBe(17);
  });

  it("does not apply skill advantage to raw ability checks", async () => {
    const cloaked = skills().withAdvantage(Skill.STEALTH, "Boots of Elvenkind");
    const profile = abilityCheckProfile({ pb: 2, skills: cloaked });
    const result = await resolver([4, 17]).resolve(profile.d20Test(abilityCheck(Ability.DEX)));

    expect(result.total).toBe(4);
  });

  it("does not apply skill disadvantage to raw ability checks", async () => {
    const armored = skills().withDisadvantage(Skill.STEALTH, "Plate Armor");
    const profile = abilityCheckProfile({ pb: 2, skills: armored });
    const result = await resolver([17, 4]).resolve(profile.d20Test(abilityCheck(Ability.DEX)));

    expect(result.total).toBe(17);
  });

  it("applies a per-skill floor to a matching skill check", async () => {
    const eloquent = skills().withFloor(Skill.PERSUASION, 10, "Silver Tongue");
    const profile = abilityCheckProfile({ abilities: { [Ability.CHA]: 14 }, pb: 2, skills: eloquent });
    const test = profile.d20Test(skillCheck(Skill.PERSUASION));
    const result = await resolver([3]).resolve(test);

    expect(test.floor).toStrictEqual({ minValue: 10, source: "Silver Tongue" });
    expect(result.total).toBe(12);
  });

  it("applies a per-skill floor to a custom skill check", async () => {
    const sailing = skill("sailing");
    const captain = skills().withCustomSkill(sailing, Ability.WIS).withFloor(sailing, 10);
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 12 }, pb: 2, skills: captain });
    const result = await resolver([2]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(11);
  });

  it("does not apply a per-skill floor to a different skill", async () => {
    const eloquent = skills().withFloor(Skill.PERSUASION, 10, "Silver Tongue");
    const profile = abilityCheckProfile({ pb: 2, skills: eloquent });
    const result = await resolver([3]).resolve(profile.d20Test(skillCheck(Skill.DECEPTION)));

    expect(result.total).toBe(3);
  });

  it("does not apply per-skill floors to raw ability checks", async () => {
    const eloquent = skills().withFloor(Skill.PERSUASION, 10, "Silver Tongue");
    const profile = abilityCheckProfile({ pb: 2, skills: eloquent });
    const result = await resolver([3]).resolve(profile.d20Test(abilityCheck(Ability.CHA)));

    expect(result.total).toBe(3);
  });

  it("applies a proficient floor to proficient skill checks", async () => {
    const rogue = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 2, skills: rogue });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver([3]).resolve(test);

    expect(test.floor).toStrictEqual({ minValue: 10, source: "Reliable Talent" });
    expect(result.total).toBe(14);
  });

  it("applies a proficient floor to expertise skill checks", async () => {
    const rogue = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
      .withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ pb: 2, skills: rogue });
    const result = await resolver([4]).resolve(profile.d20Test(skillCheck(Skill.STEALTH)));

    expect(result.total).toBe(14);
  });

  it("applies a proficient floor to a proficient skill check with an ability override", async () => {
    const rogue = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 14 }, pb: 2, skills: rogue });
    const result = await resolver([3]).resolve(
      profile.d20Test(skillCheck(Skill.STEALTH, Ability.STR)),
    );

    expect(result.total).toBe(14);
  });

  it("applies a proficient floor to a proficient custom skill check", async () => {
    const sailing = skill("sailing");
    const rogue = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withProficiency(sailing, ProficiencyTier.PROFICIENT)
      .withProficientFloor(10);
    const profile = abilityCheckProfile({ pb: 2, skills: rogue });
    const result = await resolver([2]).resolve(profile.d20Test(skillCheck(sailing)));

    expect(result.total).toBe(12);
  });

  it("does not apply a proficient floor to unproficient skill checks", async () => {
    const rogue = skills().withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ pb: 2, skills: rogue });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver([3]).resolve(test);

    expect(test.floor).toBeUndefined();
    expect(result.total).toBe(3);
  });

  it("does not apply a proficient floor to half-proficient skill checks", async () => {
    const bardRogue = skills()
      .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS)
      .withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ pb: 2, skills: bardRogue });
    const result = await resolver([3]).resolve(profile.d20Test(skillCheck(Skill.STEALTH)));

    expect(result.total).toBe(4);
  });

  it("does not apply a proficient floor to raw ability checks", async () => {
    const bardRogue = skills()
      .withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS)
      .withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ pb: 2, skills: bardRogue });
    const result = await resolver([3]).resolve(profile.d20Test(abilityCheck(Ability.DEX)));

    expect(result.total).toBe(4);
  });

  it("uses the per-skill floor when it exceeds a proficient floor", async () => {
    const bardRogue = skills()
      .withProficiency(Skill.PERSUASION, ProficiencyTier.PROFICIENT)
      .withProficientFloor(10, "Reliable Talent")
      .withFloor(Skill.PERSUASION, 12, "Silver Tongue");
    const profile = abilityCheckProfile({ pb: 2, skills: bardRogue });
    const test = profile.d20Test(skillCheck(Skill.PERSUASION));
    const result = await resolver([5]).resolve(test);

    expect(test.floors).toHaveLength(2);
    expect(test.floor).toStrictEqual({ minValue: 12, source: "Silver Tongue" });
    expect(result.total).toBe(14);
  });

  it("uses the proficient floor when it exceeds a per-skill floor", async () => {
    const bardRogue = skills()
      .withProficiency(Skill.PERSUASION, ProficiencyTier.PROFICIENT)
      .withProficientFloor(12, "Reliable Talent")
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue");
    const profile = abilityCheckProfile({ pb: 2, skills: bardRogue });
    const test = profile.d20Test(skillCheck(Skill.PERSUASION));
    const result = await resolver([5]).resolve(test);

    expect(test.floors).toHaveLength(2);
    expect(test.floor).toStrictEqual({ minValue: 12, source: "Reliable Talent" });
    expect(result.total).toBe(14);
  });

  it("adds proficiency bonus without advantage for a raw ability check with labeled tool proficiency", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 3 });
    const test = profile.d20Test(abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools"));
    const result = await resolver([5, 18]).resolve(test);

    expect(test.hasAdvantage).toBe(false);
    expect(result.modifiers[1]).toMatchObject({ value: 3, source: "Thieves' Tools" });
    expect(result.total).toBe(10);
  });

  it("defaults unlabeled tool proficiency modifier source to Tool Proficiency on raw checks", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 12 }, pb: 3 });
    const test = profile.d20Test(abilityCheck(Ability.DEX).withToolProficiency());
    const result = await resolver([4]).resolve(test);

    expect(result.modifiers[1]).toMatchObject({ value: 3, source: "Tool Proficiency" });
    expect(result.total).toBe(8);
  });

  it("replaces half proficiency bonus on a raw ability check with tool proficiency", async () => {
    const jack = skills().withDefaultHalfProficiency(HalfProficiencyScope.ALL_CHECKS);
    const profile = abilityCheckProfile({ pb: 4, skills: jack });
    const test = profile.d20Test(abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools"));
    const result = await resolver([5]).resolve(test);

    expect(test.context.proficiencyTier).toBe(ProficiencyTier.HALF);
    expect(result.modifiers).toHaveLength(1);
    expect(result.modifiers[0]).toMatchObject({ value: 4, source: "Thieves' Tools" });
    expect(result.total).toBe(9);
  });

  it("applies proficient floors to raw ability checks with tool proficiency", async () => {
    const rogue = skills().withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ pb: 2, skills: rogue });
    const test = profile.d20Test(abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools"));
    const result = await resolver([3]).resolve(test);

    expect(test.floor).toStrictEqual({ minValue: 10, source: "Reliable Talent" });
    expect(result.total).toBe(12);
  });

  it("freezes toolProficiency on produced AbilityCheckContext", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 3 });
    const test = profile.d20Test(abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools"));

    expect(test.context.toolProficiency).toBeDefined();
    expect(Object.isFrozen(test.context.toolProficiency)).toBe(true);
  });

  it("serializes AbilityCheckContext with toolProficiency cleanly to JSON", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 3 });
    const test = profile.d20Test(abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools"));

    expect(JSON.parse(JSON.stringify(test.context))).toEqual({
      kind: "ability-check",
      ability: "dexterity",
      proficiencyTier: "none",
      toolProficiency: { source: "Thieves' Tools" },
    });
  });

  it("adds proficiency bonus without advantage for an unproficient skill with tool proficiency", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 12 }, pb: 3 });
    const test = profile.d20Test(skillCheck(Skill.INVESTIGATION).withToolProficiency());
    const result = await resolver([4, 19]).resolve(test);

    expect(test.hasAdvantage).toBe(false);
    expect(test.context.proficiencyTier).toBe(ProficiencyTier.NONE);
    expect(result.modifiers[1]).toMatchObject({ value: 3, source: "Tool Proficiency" });
    expect(result.total).toBe(8);
  });

  it("replaces half proficiency bonus without advantage for a half-proficient skill with tool proficiency", async () => {
    const jack = skills().withDefaultHalfProficiency(HalfProficiencyScope.SKILLS);
    const profile = abilityCheckProfile({ pb: 4, skills: jack });
    const test = profile.d20Test(
      skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools"),
    );
    const result = await resolver([5, 19]).resolve(test);

    expect(test.context.proficiencyTier).toBe(ProficiencyTier.HALF);
    expect(result.modifiers).toHaveLength(1);
    expect(result.modifiers[0]).toMatchObject({ value: 4, source: "Thieves' Tools" });
    expect(result.total).toBe(9);
  });

  it("grants advantage without stacking proficiency bonus for a proficient skill with tool proficiency", async () => {
    const rogue = skills().withProficiency(Skill.INVESTIGATION, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ pb: 3, skills: rogue });
    const test = profile.d20Test(
      skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools"),
    );
    const result = await resolver([4, 17]).resolve(test);

    expect(test.context.proficiencyTier).toBe(ProficiencyTier.PROFICIENT);
    expect(test.advantageSources).toStrictEqual([{ count: 2, source: "Thieves' Tools" }]);
    expect(result.total).toBe(20);
  });

  it("grants advantage without stacking proficiency bonus for an expertise skill with unlabeled tool proficiency", async () => {
    const rogue = skills().withProficiency(Skill.INVESTIGATION, ProficiencyTier.EXPERTISE);
    const profile = abilityCheckProfile({ pb: 3, skills: rogue });
    const test = profile.d20Test(skillCheck(Skill.INVESTIGATION).withToolProficiency());
    const result = await resolver([4, 16]).resolve(test);

    expect(test.context.proficiencyTier).toBe(ProficiencyTier.EXPERTISE);
    expect(test.advantageSources).toStrictEqual([{ count: 2, source: "Tool Proficiency" }]);
    expect(result.total).toBe(22);
  });

  it("cancels tool synergy advantage with skill disadvantage to a straight roll", async () => {
    const armoredRogue = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withDisadvantage(Skill.STEALTH, "Plate Armor");
    const profile = abilityCheckProfile({ pb: 2, skills: armoredRogue });
    const test = profile.d20Test(skillCheck(Skill.STEALTH).withToolProficiency("Thieves' Tools"));
    const result = await resolver([11, 3]).resolve(test);

    expect(test.advantageSources).toStrictEqual([{ count: 2, source: "Thieves' Tools" }]);
    expect(test.disadvantageSources).toStrictEqual([{ count: 2, source: "Plate Armor" }]);
    expect(result.slots).toHaveLength(1);
    expect(result.total).toBe(13);
  });

  it("applies proficient floors to unproficient skill checks with tool proficiency", async () => {
    const rogue = skills().withProficientFloor(10, "Reliable Talent");
    const profile = abilityCheckProfile({ pb: 2, skills: rogue });
    const test = profile.d20Test(
      skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools"),
    );
    const result = await resolver([3]).resolve(test);

    expect(test.floor).toStrictEqual({ minValue: 10, source: "Reliable Talent" });
    expect(result.total).toBe(12);
  });

  it("computes passive score as 10 plus ability modifier for a raw ability check", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 16 }, pb: 2 });

    expect(profile.passiveScore(abilityCheck(Ability.DEX))).toBe(13);
  });

  it("computes passive score with proficiency, ability bonuses, and flat modifiers", () => {
    const observant = skills()
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
      .withAbilityBonus(Skill.PERCEPTION, Ability.INT, { source: "Insightful" })
      .plus(Skill.PERCEPTION, 5, "Observant");
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 12, [Ability.WIS]: 15 }, pb: 2, skills: observant });

    expect(profile.passiveScore(skillCheck(Skill.PERCEPTION))).toBe(20);
  });

  it("computes passive score with negative ability and flat modifiers", () => {
    const burdened = skills().minus(Skill.STEALTH, 2, "Clanking Gear");
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 8 }, pb: 2, skills: burdened });

    expect(profile.passiveScore(skillCheck(Skill.STEALTH))).toBe(7);
  });

  it("computes passive score for a custom skill check with an ability override", () => {
    const sailing = skill("sailing");
    const sailor = skills()
      .withCustomSkill(sailing, Ability.WIS)
      .withProficiency(sailing, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 16 }, pb: 2, skills: sailor });

    expect(profile.passiveScore(skillCheck(sailing, Ability.STR))).toBe(15);
  });

  it("adds 5 to passive score when the check has advantage", () => {
    const alert = skills()
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
      .withAdvantage(Skill.PERCEPTION, "Keen Sight");
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14 }, pb: 2, skills: alert });

    expect(profile.passiveScore(skillCheck(Skill.PERCEPTION))).toBe(19);
  });

  it("subtracts 5 from passive score when the check has disadvantage", () => {
    const dim = skills()
      .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
      .withDisadvantage(Skill.PERCEPTION, "Dim Light");
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14 }, pb: 2, skills: dim });

    expect(profile.passiveScore(skillCheck(Skill.PERCEPTION))).toBe(9);
  });

  it("applies no advantage adjustment to passive score when advantage and disadvantage cancel", () => {
    const mixed = skills()
      .withAdvantage(Skill.PERCEPTION, "Keen Sight")
      .withDisadvantage(Skill.PERCEPTION, "Dim Light");
    const profile = abilityCheckProfile({ abilities: { [Ability.WIS]: 14 }, pb: 2, skills: mixed });

    expect(profile.passiveScore(skillCheck(Skill.PERCEPTION))).toBe(12);
  });

  it("applies tool proficiency bonus and skill synergy advantage to passive score", () => {
    const rogue = skills().withProficiency(Skill.INVESTIGATION, ProficiencyTier.PROFICIENT);
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 12 }, pb: 3, skills: rogue });
    const check = skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools");

    expect(profile.passiveScore(check)).toBe(19);
  });

  it("clamps passive score base to a per-skill floor even with disadvantage", () => {
    const eloquent = skills()
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue")
      .withDisadvantage(Skill.PERSUASION, "Hostile");
    const profile = abilityCheckProfile({ abilities: { [Ability.CHA]: 14 }, pb: 2, skills: eloquent });

    expect(profile.passiveScore(skillCheck(Skill.PERSUASION))).toBe(12);
  });

  it("clamps passive score base to a proficient floor even with disadvantage", () => {
    const armoredRogue = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficientFloor(10, "Reliable Talent")
      .withDisadvantage(Skill.STEALTH, "Plate Armor");
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 2, skills: armoredRogue });

    expect(profile.passiveScore(skillCheck(Skill.STEALTH))).toBe(14);
  });

  it("raises a straight passive score when the floor exceeds 10", () => {
    const eloquent = skills().withFloor(Skill.PERSUASION, 12, "Mastery");
    const profile = abilityCheckProfile({ abilities: { [Ability.CHA]: 12 }, pb: 2, skills: eloquent });

    expect(profile.passiveScore(skillCheck(Skill.PERSUASION))).toBe(13);
  });

  it("keeps the advantage passive base of 15 when the floor is lower than 15", () => {
    const eloquent = skills()
      .withAdvantage(Skill.PERSUASION, "Charm")
      .withFloor(Skill.PERSUASION, 10, "Silver Tongue");
    const profile = abilityCheckProfile({ abilities: { [Ability.CHA]: 12 }, pb: 2, skills: eloquent });

    expect(profile.passiveScore(skillCheck(Skill.PERSUASION))).toBe(16);
  });

  it("raises an advantaged passive score when the floor exceeds 15", () => {
    const eloquent = skills()
      .withAdvantage(Skill.PERSUASION, "Charm")
      .withFloor(Skill.PERSUASION, 18, "Boon");
    const profile = abilityCheckProfile({ abilities: { [Ability.CHA]: 12 }, pb: 2, skills: eloquent });

    expect(profile.passiveScore(skillCheck(Skill.PERSUASION))).toBe(19);
  });

  it("freezes AbilityCheckProfile and its produced D20Test context", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 18, [Ability.CON]: 14, [Ability.INT]: 12, [Ability.WIS]: 15, [Ability.CHA]: 8 }, pb: 3 });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));

    expect(Object.isFrozen(profile)).toBe(true);
    expect(Object.isFrozen(test.context)).toBe(true);
  });

  it("serializes AbilityCheckProfile and produced D20Test context cleanly to JSON", () => {
    const profile = abilityCheckProfile({
      abilities: {
        [Ability.STR]: 10, [Ability.DEX]: 18, [Ability.CON]: 14,
        [Ability.INT]: 12, [Ability.WIS]: 15, [Ability.CHA]: 8,
      },
      pb: 3,
      skills: skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT),
    });
    const test = profile.d20Test(skillCheck(Skill.STEALTH));

    expect(JSON.parse(JSON.stringify(test.context))).toEqual({
      kind: "ability-check",
      ability: "dexterity",
      skill: "stealth",
      proficiencyTier: "proficient",
    });
    expect(JSON.parse(JSON.stringify(profile))).toEqual({
      abilities: {
        strength: 10, dexterity: 18, constitution: 14,
        intelligence: 12, wisdom: 15, charisma: 8,
      },
      proficiencyBonus: { value: 3 },
      skills: {
        proficiencies: [{ skill: "stealth", tier: "proficient" }],
        customSkills: [],
        defaultHalfProficiency: "none",
        abilityBonuses: [],
        flatBonuses: [],
        advantageSources: [],
        disadvantageSources: [],
        floors: [],
        proficientFloors: [],
      },
    });
  });

  it.each([[null], [undefined], [[]]])(
    "rejects non-object subject %j on AbilityCheckProfile construction",
    (badSubject) => {
      expect(() => new AbilityCheckProfile(badSubject as never)).toThrow(TypeError);
    },
  );

  it("rejects non-AbilityScores abilities on AbilityCheckProfile construction", () => {
    expect(
      () =>
        new AbilityCheckProfile({
          abilities: {} as never,
          proficiencyBonus: new ProficiencyBonus(2),
          skills: skills(),
        }),
    ).toThrow(TypeError);
  });

  it("rejects non-ProficiencyBonus proficiencyBonus on AbilityCheckProfile construction", () => {
    expect(
      () =>
        new AbilityCheckProfile({
          abilities: abilityScores({}),
          proficiencyBonus: { value: 2 } as never,
          skills: skills(),
        }),
    ).toThrow(TypeError);
  });

  it("rejects non-Skills skills on AbilityCheckProfile construction", () => {
    expect(
      () =>
        new AbilityCheckProfile({
          abilities: abilityScores({}),
          proficiencyBonus: new ProficiencyBonus(2),
          skills: {} as never,
        }),
    ).toThrow(TypeError);
  });

  it.each([
    null,
    { kind: "skill", skill: "stealth" },
    { kind: "ability", ability: "strength" },
    { kind: "any-skill", checks: [] },
  ])("rejects non-AbilityCheck input %j in d20Test", (badCheck) => {
    const profile = abilityCheckProfile({ pb: 2 });
    expect(() => profile.d20Test(badCheck as never)).toThrow(TypeError);
  });

  it.each([
    null,
    { kind: "skill", skill: "stealth" },
    { kind: "ability", ability: "strength" },
    { kind: "any-skill", checks: [] },
  ])("rejects non-AbilityCheck input %j in passiveScore", (badCheck) => {
    const profile = abilityCheckProfile({ pb: 2 });
    expect(() => profile.passiveScore(badCheck as never)).toThrow(TypeError);
  });
});
