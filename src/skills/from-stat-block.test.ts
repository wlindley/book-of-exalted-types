import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { abilityScores } from "../testing/ability-check.js";
import {
  AbilityCheckProfile,
  ProficiencyTier,
  Skill,
  Skills,
  skill,
  skillCheck,
  skills,
  type SkillsInit,
  type StatBlockSkillsInit,
} from "./index.js";

function load(options: {
  skills: StatBlockSkillsInit["skills"];
  abilities?: Partial<Record<Ability, number>>;
  pb?: number;
  source?: string;
}): Skills {
  return Skills.fromStatBlock({
    abilities: abilityScores(options.abilities),
    proficiencyBonus: new ProficiencyBonus(options.pb ?? 2),
    skills: options.skills,
    ...(options.source !== undefined ? { source: options.source } : {}),
  });
}

describe("Skills.fromStatBlock", () => {
  it("returns the empty Skills singleton for an empty skills map", () => {
    expect(load({ skills: {} })).toBe(skills());
  });

  it("decomposes an exact proficient bonus (1x PB) with no residual", () => {
    const loaded = load({ abilities: { [Ability.DEX]: 14 }, pb: 3, skills: { [Skill.STEALTH]: 5 } });
    expect(loaded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
    expect(loaded.flatBonuses).toStrictEqual([]);
  });

  it("decomposes an exact expertise bonus (2x PB) with no residual", () => {
    const loaded = load({ abilities: { [Ability.WIS]: 13 }, pb: 6, skills: { [Skill.PERCEPTION]: 13 } });
    expect(loaded.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.EXPERTISE);
    expect(loaded.flatBonuses).toStrictEqual([]);
  });

  it("decomposes a bonus equal to the ability modifier as NONE with no residual", () => {
    const loaded = load({ abilities: { [Ability.STR]: 16 }, pb: 2, skills: { [Skill.ATHLETICS]: 3 } });
    expect(loaded.proficiency(Skill.ATHLETICS)).toBe(ProficiencyTier.NONE);
    expect(loaded.flatBonuses).toStrictEqual([]);
  });

  it("normalizes negative zero bonus without leaking negative zero", () => {
    const loaded = load({ abilities: { [Ability.DEX]: 10 }, pb: 2, skills: { [Skill.STEALTH]: -0 } });
    expect(loaded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
    expect(loaded.flatBonuses).toStrictEqual([]);
  });

  it("decomposes a sub-PB positive bonus as NONE with a Stat Block residual rather than HALF", () => {
    const loaded = load({ abilities: { [Ability.WIS]: 10 }, pb: 2, skills: { [Skill.PERCEPTION]: 1 } });
    expect(loaded.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.NONE);
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.PERCEPTION, value: 1, source: "Stat Block" }]);
  });

  it("decomposes a bonus between PB and doubled PB as PROFICIENT with a positive residual", () => {
    const loaded = load({ abilities: { [Ability.DEX]: 13 }, pb: 2, skills: { [Skill.STEALTH]: 4 } });
    expect(loaded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.PROFICIENT);
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.STEALTH, value: 1, source: "Stat Block" }]);
  });

  it("decomposes a bonus above doubled PB as EXPERTISE with a positive residual", () => {
    const loaded = load({ abilities: { [Ability.WIS]: 12 }, pb: 2, skills: { [Skill.PERCEPTION]: 7 } });
    expect(loaded.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.EXPERTISE);
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.PERCEPTION, value: 2, source: "Stat Block" }]);
  });

  it("decomposes a bonus below the ability modifier as NONE with a negative residual", () => {
    const loaded = load({ abilities: { [Ability.STR]: 12 }, pb: 2, skills: { [Skill.ATHLETICS]: -1 } });
    expect(loaded.proficiency(Skill.ATHLETICS)).toBe(ProficiencyTier.NONE);
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.ATHLETICS, value: -2, source: "Stat Block" }]);
  });

  it("never infers PROFICIENT or EXPERTISE when proficiencyBonus is zero", () => {
    const loaded = load({ abilities: { [Ability.DEX]: 10 }, pb: 0, skills: { [Skill.STEALTH]: 3 } });
    expect(loaded.proficiency(Skill.STEALTH)).toBe(ProficiencyTier.NONE);
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.STEALTH, value: 3, source: "Stat Block" }]);
  });

  it("recalculates decomposed skills when ability scores change", () => {
    const baseAbilities = abilityScores({ [Ability.DEX]: 10 });
    const pb = new ProficiencyBonus(6);
    const loaded = Skills.fromStatBlock({
      abilities: baseAbilities, proficiencyBonus: pb, skills: { [Skill.STEALTH]: 6 },
    });
    const profile = new AbilityCheckProfile({
      abilities: baseAbilities.with(Ability.DEX, 14), proficiencyBonus: pb, skills: loaded,
    });
    expect(profile.passiveScore(skillCheck(Skill.STEALTH))).toBe(18);
  });

  it("recalculates decomposed skills for variant ability checks", () => {
    const abilities = abilityScores({ [Ability.STR]: 18, [Ability.DEX]: 10 });
    const pb = new ProficiencyBonus(6);
    const loaded = Skills.fromStatBlock({ abilities, proficiencyBonus: pb, skills: { [Skill.STEALTH]: 6 } });
    const profile = new AbilityCheckProfile({ abilities, proficiencyBonus: pb, skills: loaded });
    expect(profile.passiveScore(skillCheck(Skill.STEALTH, Ability.STR))).toBe(20);
  });

  it("round-trips stat-block Skills cleanly through JSON", () => {
    const loaded = load({
      abilities: { [Ability.DEX]: 13, [Ability.WIS]: 13 },
      pb: 2,
      skills: { [Skill.PERCEPTION]: 5, [Skill.STEALTH]: 4 },
    });
    const parsed = JSON.parse(JSON.stringify(loaded)) as SkillsInit;
    expect(new Skills(parsed)).toEqual(loaded);
  });

  it("throws TypeError when init is null", () => {
    expect(() => Skills.fromStatBlock(null as unknown as StatBlockSkillsInit)).toThrow(TypeError);
  });

  it("throws TypeError when init is not an object", () => {
    expect(() => Skills.fromStatBlock("bad" as unknown as StatBlockSkillsInit)).toThrow(TypeError);
  });

  it("throws TypeError when init is an array", () => {
    expect(() => Skills.fromStatBlock([] as unknown as StatBlockSkillsInit)).toThrow(TypeError);
  });

  it("throws TypeError when init.skills is null", () => {
    expect(() => load({ skills: null as unknown as StatBlockSkillsInit["skills"] })).toThrow(TypeError);
  });

  it("throws TypeError when init.skills is not an object", () => {
    expect(() => load({ skills: "bad" as unknown as StatBlockSkillsInit["skills"] })).toThrow(TypeError);
  });

  it("throws TypeError when init.skills is an array", () => {
    expect(() => load({ skills: [] as unknown as StatBlockSkillsInit["skills"] })).toThrow(TypeError);
  });

  it("throws TypeError when init.skills is undefined", () => {
    expect(() => load({ skills: undefined as unknown as StatBlockSkillsInit["skills"] })).toThrow(TypeError);
  });

  it("throws TypeError when a skill entry value is a string", () => {
    expect(() => load({ skills: { [Skill.STEALTH]: "5" as unknown as number } })).toThrow(TypeError);
  });

  it("throws RangeError on duplicate skill keys after normalization", () => {
    expect(() => load({ skills: { Stealth: 4, stealth: 5 } })).toThrow(RangeError);
  });

  it("throws RangeError for an unknown custom skill without defaultAbility", () => {
    expect(() => load({ skills: { [skill("Sailing")]: 4 } })).toThrow(RangeError);
  });

  it("throws RangeError when a skill bonus is not a safe integer", () => {
    expect(() => load({ skills: { [Skill.STEALTH]: 2.5 } })).toThrow(RangeError);
  });

  it("throws RangeError when inferred expertise doubled PB exceeds Number.MAX_SAFE_INTEGER", () => {
    const hugePb = Math.floor(Number.MAX_SAFE_INTEGER / 2) + 1;
    expect(() =>
      load({ abilities: { [Ability.DEX]: 8 }, pb: hugePb, skills: { [Skill.STEALTH]: Number.MAX_SAFE_INTEGER } }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when a negative residual falls below Number.MIN_SAFE_INTEGER", () => {
    expect(() =>
      load({ abilities: { [Ability.DEX]: 12 }, pb: 2, skills: { [Skill.STEALTH]: Number.MIN_SAFE_INTEGER } }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when a positive residual exceeds Number.MAX_SAFE_INTEGER", () => {
    expect(() =>
      load({ abilities: { [Ability.DEX]: 8 }, pb: 0, skills: { [Skill.STEALTH]: Number.MAX_SAFE_INTEGER } }),
    ).toThrow(RangeError);
  });

  it("registers and decomposes a custom skill with defaultAbility", () => {
    const sailing = skill("Sailing");
    const loaded = load({
      abilities: { [Ability.WIS]: 14 },
      pb: 2,
      skills: { [sailing]: { bonus: 5, defaultAbility: Ability.WIS } },
    });
    expect(loaded.defaultAbility(sailing)).toBe(Ability.WIS);
    expect(loaded.proficiency(sailing)).toBe(ProficiencyTier.PROFICIENT);
    expect(loaded.flatBonuses).toStrictEqual([{ skill: sailing, value: 1, source: "Stat Block" }]);
  });

  it("registers a custom skill even when decomposed tier is NONE and residual is zero", () => {
    const swampLore = skill("Swamp Lore");
    const abilities = abilityScores({ [Ability.WIS]: 12 });
    const pb = new ProficiencyBonus(2);
    const loaded = Skills.fromStatBlock({
      abilities, proficiencyBonus: pb,
      skills: { [swampLore]: { bonus: 1, defaultAbility: Ability.WIS } },
    });
    const profile = new AbilityCheckProfile({ abilities, proficiencyBonus: pb, skills: loaded });
    expect(loaded.defaultAbility(swampLore)).toBe(Ability.WIS);
    expect(profile.passiveScore(skillCheck(swampLore))).toBe(11);
  });

  it("uses init.source as the residual flat bonus source", () => {
    const loaded = load({
      abilities: { [Ability.DEX]: 13 }, pb: 2, source: "Monster Trait", skills: { [Skill.STEALTH]: 4 },
    });
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.STEALTH, value: 1, source: "Monster Trait" }]);
  });

  it("uses per-entry source over default Stat Block label when init.source is omitted", () => {
    const loaded = load({
      abilities: { [Ability.WIS]: 10 }, pb: 2, skills: { [Skill.PERCEPTION]: { bonus: 1, source: "Alertness" } },
    });
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.PERCEPTION, value: 1, source: "Alertness" }]);
  });

  it("prefers per-entry source over init.source", () => {
    const loaded = load({
      abilities: { [Ability.WIS]: 10 }, pb: 2, source: "Monster Trait",
      skills: { [Skill.PERCEPTION]: { bonus: 1, source: "Alertness" } },
    });
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.PERCEPTION, value: 1, source: "Alertness" }]);
  });

  it("preserves an explicit empty string source without falling back to Stat Block", () => {
    const loaded = load({
      abilities: { [Ability.WIS]: 10 }, pb: 2, source: "", skills: { [Skill.PERCEPTION]: 1 },
    });
    expect(loaded.flatBonuses).toStrictEqual([{ skill: Skill.PERCEPTION, value: 1, source: "" }]);
  });

  it("supports fluent chaining on stat-block-constructed Skills", () => {
    const loaded = load({
      abilities: { [Ability.WIS]: 13 }, pb: 6, skills: { [Skill.PERCEPTION]: 13 },
    }).withAdvantage(Skill.PERCEPTION, "Keen Sight");
    expect(loaded.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.EXPERTISE);
    expect(loaded.advantageSources).toStrictEqual([{ skill: Skill.PERCEPTION, source: "Keen Sight" }]);
  });

  it("throws RangeError when defaultAbility is provided for a standard skill", () => {
    expect(() => load({ skills: { [Skill.STEALTH]: { bonus: 6, defaultAbility: Ability.DEX } } })).toThrow(RangeError);
  });

  it("throws RangeError when a custom skill object entry omits defaultAbility", () => {
    expect(() => load({ skills: { [skill("Sailing")]: { bonus: 4 } } })).toThrow(RangeError);
  });

  it("throws RangeError when a custom skill has an unknown runtime defaultAbility", () => {
    expect(() =>
      load({ skills: { [skill("Sailing")]: { bonus: 4, defaultAbility: "luck" as Ability } } }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when a custom skill has null defaultAbility", () => {
    expect(() =>
      load({ skills: { [skill("Sailing")]: { bonus: 4, defaultAbility: null as unknown as Ability } } }),
    ).toThrow(RangeError);
  });

  it("throws TypeError when a skill entry value is null", () => {
    expect(() => load({ skills: { [Skill.STEALTH]: null as unknown as number } })).toThrow(TypeError);
  });

  it("throws TypeError when a skill entry value is an array", () => {
    expect(() => load({ skills: { [Skill.STEALTH]: [] as unknown as number } })).toThrow(TypeError);
  });

  it("throws RangeError when an object skill entry is missing bonus", () => {
    expect(() =>
      load({ skills: { [skill("Sailing")]: { defaultAbility: Ability.WIS } as unknown as number } }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when an object skill entry has a non-safe-integer bonus", () => {
    expect(() => load({ skills: { [Skill.STEALTH]: { bonus: 1.5 } } })).toThrow(RangeError);
  });

  it("throws TypeError when abilities is not an AbilityScores even when skills is empty", () => {
    expect(() =>
      Skills.fromStatBlock({
        abilities: {} as never,
        proficiencyBonus: new ProficiencyBonus(2),
        skills: {},
      }),
    ).toThrow(TypeError);
  });

  it("throws TypeError when proficiencyBonus is not a ProficiencyBonus even when skills is empty", () => {
    expect(() =>
      Skills.fromStatBlock({
        abilities: abilityScores({}),
        proficiencyBonus: { value: 2 } as never,
        skills: {},
      }),
    ).toThrow(TypeError);
  });
});
