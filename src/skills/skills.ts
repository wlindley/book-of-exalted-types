import type { Ability } from "../abilities/index.js";
import { assertOneOf } from "../internal/validation.js";
import { assertAbility, defaultAbilityOf, isStandardSkill, skill, type Skill } from "./skill.js";

export enum ProficiencyTier {
  NONE = "none",
  PROFICIENT = "proficient",
  EXPERTISE = "expertise",
}

const PROFICIENCY_TIERS: ReadonlySet<string> = new Set(Object.values(ProficiencyTier));

export interface SkillProficiencyEntry {
  readonly skill: Skill;
  readonly tier: ProficiencyTier;
}

export interface CustomSkillEntry {
  readonly skill: Skill;
  readonly defaultAbility: Ability;
}

export interface SkillsInit {
  readonly proficiencies?: readonly SkillProficiencyEntry[];
  readonly customSkills?: readonly CustomSkillEntry[];
}

function normalizeProficiencies(
  entries: readonly SkillProficiencyEntry[],
): readonly SkillProficiencyEntry[] {
  const seen = new Set<Skill>();
  const normalized: SkillProficiencyEntry[] = [];
  for (const entry of entries) {
    const id = skill(entry.skill);
    assertOneOf(entry.tier, PROFICIENCY_TIERS, "proficiency tier");
    if (seen.has(id)) {
      throw new RangeError(`Duplicate skill proficiency entry: ${id}`);
    }
    seen.add(id);
    if (entry.tier !== ProficiencyTier.NONE) {
      normalized.push(Object.freeze({ skill: id, tier: entry.tier }));
    }
  }
  return Object.freeze(normalized);
}

function validateCustomSkillEntry(target: Skill, defaultAbility: Ability): CustomSkillEntry {
  const id = skill(target);
  if (isStandardSkill(id)) {
    throw new RangeError(`Cannot register standard skill as custom skill: ${id}`);
  }
  assertAbility(defaultAbility);
  return Object.freeze({ skill: id, defaultAbility });
}

function normalizeCustomSkills(
  entries: readonly CustomSkillEntry[],
): readonly CustomSkillEntry[] {
  const seen = new Set<Skill>();
  const normalized: CustomSkillEntry[] = [];
  for (const entry of entries) {
    const valid = validateCustomSkillEntry(entry.skill, entry.defaultAbility);
    if (seen.has(valid.skill)) {
      throw new RangeError(`Duplicate custom skill entry: ${valid.skill}`);
    }
    seen.add(valid.skill);
    normalized.push(valid);
  }
  return Object.freeze(normalized);
}

export class Skills {
  readonly proficiencies: readonly SkillProficiencyEntry[];
  readonly customSkills: readonly CustomSkillEntry[];

  constructor(init: SkillsInit = {}) {
    this.proficiencies = normalizeProficiencies(init.proficiencies ?? []);
    this.customSkills = normalizeCustomSkills(init.customSkills ?? []);
    Object.freeze(this);
  }

  proficiency(target: Skill): ProficiencyTier {
    const id = skill(target);
    const entry = this.proficiencies.find((item) => item.skill === id);
    return entry?.tier ?? ProficiencyTier.NONE;
  }

  defaultAbility(target: Skill): Ability | undefined {
    const id = skill(target);
    if (isStandardSkill(id)) {
      return defaultAbilityOf(id);
    }
    return this.customSkills.find((item) => item.skill === id)?.defaultAbility;
  }

  withProficiency(target: Skill, tier: ProficiencyTier): Skills {
    const id = skill(target);
    assertOneOf(tier, PROFICIENCY_TIERS, "proficiency tier");
    if (this.proficiency(id) === tier) {
      return this;
    }
    const exists = this.proficiencies.some((item) => item.skill === id);
    const next =
      tier === ProficiencyTier.NONE
        ? this.proficiencies.filter((item) => item.skill !== id)
        : exists
          ? this.proficiencies.map((item) => (item.skill === id ? { skill: id, tier } : item))
          : [...this.proficiencies, { skill: id, tier }];
    return this.#with({ proficiencies: next });
  }

  withCustomSkill(target: Skill, defaultAbility: Ability): Skills {
    const entry = validateCustomSkillEntry(target, defaultAbility);
    const existing = this.customSkills.find((item) => item.skill === entry.skill);
    if (existing?.defaultAbility === entry.defaultAbility) {
      return this;
    }
    const next = existing
      ? this.customSkills.map((item) => (item.skill === entry.skill ? entry : item))
      : [...this.customSkills, entry];
    return this.#with({ customSkills: next });
  }

  #with(patch: Partial<SkillsInit>): Skills {
    return new Skills({
      proficiencies: patch.proficiencies ?? this.proficiencies,
      customSkills: patch.customSkills ?? this.customSkills,
    });
  }
}

const EMPTY_SKILLS = new Skills();

export function skills(): Skills {
  return EMPTY_SKILLS;
}
