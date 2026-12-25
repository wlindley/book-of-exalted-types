import { skill, type Skill } from "./skill.js";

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

export interface SkillsInit {
  readonly proficiencies?: readonly SkillProficiencyEntry[];
}

function assertProficiencyTier(tier: ProficiencyTier): void {
  if (!PROFICIENCY_TIERS.has(tier)) {
    throw new RangeError(`Unknown proficiency tier: ${String(tier)}`);
  }
}

function normalizeProficiencies(
  entries: readonly SkillProficiencyEntry[],
): readonly SkillProficiencyEntry[] {
  const seen = new Set<Skill>();
  const normalized: SkillProficiencyEntry[] = [];
  for (const entry of entries) {
    const id = skill(entry.skill);
    assertProficiencyTier(entry.tier);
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

export class Skills {
  readonly proficiencies: readonly SkillProficiencyEntry[];

  constructor(init: SkillsInit = {}) {
    this.proficiencies = normalizeProficiencies(init.proficiencies ?? []);
    Object.freeze(this);
  }

  proficiency(target: Skill): ProficiencyTier {
    const id = skill(target);
    const entry = this.proficiencies.find((item) => item.skill === id);
    return entry?.tier ?? ProficiencyTier.NONE;
  }

  withProficiency(target: Skill, tier: ProficiencyTier): Skills {
    const id = skill(target);
    assertProficiencyTier(tier);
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
    return new Skills({ proficiencies: next });
  }
}

const EMPTY_SKILLS = new Skills();

export function skills(): Skills {
  return EMPTY_SKILLS;
}
