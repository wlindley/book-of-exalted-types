import { describe, expect, it } from "vitest";
import { Ability, AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver } from "../d20-test/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  AbilityCheckProfile,
  ProficiencyTier,
  RawAbilityCheck,
  Skill,
  SkillCheck,
  abilityCheck,
  skill,
  skillCheck,
  skills,
  type AbilityCheckContext,
  type Skills,
} from "./index.js";

function makeProfile(
  scores: [number, number, number, number, number, number],
  pb: number,
  skillSet: Skills = skills(),
): AbilityCheckProfile {
  return new AbilityCheckProfile({
    abilities: new AbilityScores({
      [Ability.STR]: scores[0], [Ability.DEX]: scores[1], [Ability.CON]: scores[2],
      [Ability.INT]: scores[3], [Ability.WIS]: scores[4], [Ability.CHA]: scores[5],
    }),
    proficiencyBonus: new ProficiencyBonus(pb),
    skills: skillSet,
  });
}

function resolver(rolls: readonly number[]): D20TestResolver<AbilityCheckContext> {
  return new D20TestResolver<AbilityCheckContext>(sequenceRng(rolls));
}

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

  it("throws RangeError for unknown runtime abilities or empty skill names", () => {
    expect(() => abilityCheck("luck" as Ability)).toThrow(RangeError);
    expect(() => skillCheck(Skill.STEALTH, "toString" as Ability)).toThrow(RangeError);
    expect(() => skillCheck("" as Skill)).toThrow(RangeError);
  });
});

describe("AbilityCheckProfile", () => {
  it("resolves a raw ability check asynchronously with frozen context omitting skill", async () => {
    const profile = makeProfile([10, 16, 10, 10, 10, 10], 3);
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

  it("resolves unproficient, proficient, and expertise skill checks", async () => {
    const trained = skills()
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withProficiency(Skill.HISTORY, ProficiencyTier.EXPERTISE);
    const profile = makeProfile([10, 18, 10, 18, 14, 10], 4, trained);

    const perception = await resolver([10]).resolve(profile.d20Test(skillCheck(Skill.PERCEPTION)));
    const stealth = await resolver([10]).resolveAgainst(profile.d20Test(skillCheck(Skill.STEALTH)), 18);
    const history = await resolver([5]).resolve(profile.d20Test(skillCheck(Skill.HISTORY)));

    expect(perception.total).toBe(12);
    expect(stealth.succeeded).toBe(true);
    expect(stealth.rolled).toBe(true);
    if (stealth.rolled) expect(stealth.result.total).toBe(18);
    expect(history.total).toBe(17);
    expect(history.context.proficiencyTier).toBe(ProficiencyTier.EXPERTISE);
  });

  it("handles negative modifiers and omits zero ability or proficiency bonuses", async () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);
    const zeroProfile = makeProfile([10, 10, 10, 8, 10, 10], 0, trained);
    const stealthTest = zeroProfile.d20Test(skillCheck(Skill.STEALTH));
    const arcanaResult = await resolver([10]).resolve(zeroProfile.d20Test(skillCheck(Skill.ARCANA)));

    expect(stealthTest.modifiers).toEqual([]);
    expect(arcanaResult.total).toBe(9);
  });

  it("overrides a skill check's default ability directly", async () => {
    const trained = skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT);
    const profile = makeProfile([18, 10, 10, 10, 10, 10], 3, trained);
    const result = await resolver([8]).resolve(profile.d20Test(skillCheck(Skill.STEALTH, Ability.STR)));

    expect(result.total).toBe(15);
    expect(result.context.ability).toBe(Ability.STR);
  });

  it("resolves a custom skill with an explicit ability and rejects one without a default", async () => {
    const sailing = skill("sailing");
    const trained = skills().withProficiency(sailing, ProficiencyTier.PROFICIENT);
    const profile = makeProfile([10, 10, 10, 10, 14, 10], 2, trained);
    const result = await resolver([9]).resolve(profile.d20Test(skillCheck(sailing, Ability.WIS)));

    expect(result.total).toBe(13);
    expect(result.context.skill).toBe(sailing);
    expect(() => profile.d20Test(skillCheck(sailing))).toThrow(RangeError);
  });

  it("freezes and serializes AbilityCheckProfile and produced D20Test context cleanly to JSON", () => {
    const profile = makeProfile(
      [10, 18, 14, 12, 15, 8],
      3,
      skills().withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT),
    );
    const test = profile.d20Test(skillCheck(Skill.STEALTH));

    expect(Object.isFrozen(profile)).toBe(true);
    expect(Object.isFrozen(test.context)).toBe(true);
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
      skills: { proficiencies: [{ skill: "stealth", tier: "proficient" }] },
    });
  });
});
