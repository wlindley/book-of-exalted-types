import type { Ability, AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import type { D20Floor } from "../d20-test/index.js";
import { assertD20Face, assertSafeInteger } from "../internal/validation.js";
import {
  defaultAbilityOf,
  isStandardSkill,
  skill,
  type Skill,
  type StandardSkill,
} from "./skill-type.js";

export enum ProficiencyTier {
  NONE = "none",
  HALF = "half",
  PROFICIENT = "proficient",
  EXPERTISE = "expertise",
}

export enum HalfProficiencyScope {
  NONE = "none",
  SKILLS = "skills",
  ALL_CHECKS = "all-checks",
}

export interface SkillProficiencyEntry {
  readonly skill: Skill;
  readonly tier: ProficiencyTier;
}

export interface CustomSkillEntry {
  readonly skill: Skill;
  readonly defaultAbility: Ability;
}

export interface SkillAbilityBonusOptions {
  readonly min?: number;
  readonly source?: string;
}

export interface SkillAbilityBonus {
  readonly skill: Skill;
  readonly ability: Ability;
  readonly min?: number;
  readonly source?: string;
}

export interface SkillFlatBonus {
  readonly skill: Skill;
  readonly value: number;
  readonly source?: string;
}

export interface SkillAdvantageEntry {
  readonly skill: Skill;
  readonly source?: string;
}

export interface SkillFloorEntry {
  readonly skill: Skill;
  readonly minValue: number;
  readonly source?: string;
}

export interface SkillsInit {
  readonly proficiencies?: readonly SkillProficiencyEntry[];
  readonly customSkills?: readonly CustomSkillEntry[];
  readonly defaultHalfProficiency?: HalfProficiencyScope;
  readonly abilityBonuses?: readonly SkillAbilityBonus[];
  readonly flatBonuses?: readonly SkillFlatBonus[];
  readonly advantageSources?: readonly SkillAdvantageEntry[];
  readonly disadvantageSources?: readonly SkillAdvantageEntry[];
  readonly floors?: readonly SkillFloorEntry[];
  readonly proficientFloors?: readonly D20Floor[];
}

function normalizeProficiencies(
  entries: readonly SkillProficiencyEntry[],
): readonly SkillProficiencyEntry[] {
  const seen = new Set<Skill>();
  const normalized: SkillProficiencyEntry[] = [];
  for (const entry of entries) {
    const id = skill(entry.skill);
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

function normalizeTargetSkills(target: Skill | readonly Skill[]): ReadonlySet<Skill> {
  const items = typeof target === "string" ? [target] : target;
  const ids = new Set<Skill>();
  for (const entry of items) {
    ids.add(skill(entry));
  }
  return ids;
}

function applyProficiencies(
  current: readonly SkillProficiencyEntry[],
  targets: ReadonlySet<Skill>,
  tier: ProficiencyTier,
): readonly SkillProficiencyEntry[] | undefined {
  const missing = new Set(targets);
  let changed = false;
  const next: SkillProficiencyEntry[] = [];
  for (const entry of current) {
    if (!missing.delete(entry.skill)) {
      next.push(entry);
      continue;
    }
    if (tier !== ProficiencyTier.NONE) {
      next.push(entry.tier === tier ? entry : { skill: entry.skill, tier });
    }
    if (entry.tier !== tier) changed = true;
  }
  if (tier !== ProficiencyTier.NONE) {
    for (const id of missing) {
      next.push({ skill: id, tier });
      changed = true;
    }
  }
  return changed ? next : undefined;
}

function validateCustomSkillEntry(target: Skill, defaultAbility: Ability): CustomSkillEntry {
  const id = skill(target);
  if (isStandardSkill(id)) {
    throw new RangeError(`Cannot register standard skill as custom skill: ${id}`);
  }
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

function normalizeAbilityBonus(entry: SkillAbilityBonus): SkillAbilityBonus {
  const id = skill(entry.skill);
  const result: { skill: Skill; ability: Ability; min?: number; source?: string } = {
    skill: id,
    ability: entry.ability,
  };
  if (entry.min !== undefined) {
    assertSafeInteger(entry.min, "min");
    result.min = entry.min + 0;
  }
  if (entry.source !== undefined) {
    result.source = entry.source;
  }
  return Object.freeze(result);
}

function buildFlatBonus(id: Skill, value: number, source?: string): SkillFlatBonus {
  return Object.freeze(source !== undefined ? { skill: id, value, source } : { skill: id, value });
}

function normalizeFlatBonuses(entries: readonly SkillFlatBonus[]): readonly SkillFlatBonus[] {
  const normalized: SkillFlatBonus[] = [];
  for (const entry of entries) {
    const id = skill(entry.skill);
    assertSafeInteger(entry.value, "value");
    if (entry.value !== 0) {
      normalized.push(buildFlatBonus(id, entry.value, entry.source));
    }
  }
  return Object.freeze(normalized);
}

function buildAdvantageEntry(target: Skill, source?: string): SkillAdvantageEntry {
  const id = skill(target);
  return Object.freeze(source !== undefined ? { skill: id, source } : { skill: id });
}

function buildSkillFloor(target: Skill, minValue: number, source?: string): SkillFloorEntry {
  const id = skill(target);
  assertD20Face(minValue, "minValue");
  return Object.freeze(
    source !== undefined ? { skill: id, minValue, source } : { skill: id, minValue },
  );
}

function buildProficientFloor(minValue: number, source?: string): D20Floor {
  assertD20Face(minValue, "minValue");
  return Object.freeze(source !== undefined ? { minValue, source } : { minValue });
}

function freezeEntries<T>(
  entries: readonly T[] | undefined,
  normalize: (entry: T) => T,
): readonly T[] {
  return Object.freeze((entries ?? []).map(normalize));
}

export interface StatBlockSkillSpec {
  readonly bonus: number;
  readonly defaultAbility?: Ability;
  readonly source?: string;
}

export type StatBlockSkillValue = number | StatBlockSkillSpec;

export type StatBlockSkillsMap = Readonly<
  Partial<Record<StandardSkill, StatBlockSkillValue>> & Record<string, StatBlockSkillValue>
>;

export interface StatBlockSkillsInit {
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills: StatBlockSkillsMap;
  readonly source?: string;
}

const DEFAULT_STAT_BLOCK_SOURCE = "Stat Block";

function decomposeStatBlockBonus(
  bonus: number,
  modifier: number,
  proficiencyBonus: ProficiencyBonus,
): { readonly tier: ProficiencyTier; readonly residual: number } {
  const delta = BigInt(bonus) - BigInt(modifier);
  const pb = BigInt(proficiencyBonus.value);
  let tier: ProficiencyTier;
  let residualBig: bigint;
  if (pb > 0n && delta >= pb * 2n) {
    const doubled = BigInt(proficiencyBonus.doubled);
    tier = ProficiencyTier.EXPERTISE;
    residualBig = delta - doubled;
  } else if (pb > 0n && delta >= pb) {
    tier = ProficiencyTier.PROFICIENT;
    residualBig = delta - pb;
  } else {
    tier = ProficiencyTier.NONE;
    residualBig = delta;
  }
  const residual = Number(residualBig);
  assertSafeInteger(residual, "residual");
  return { tier, residual };
}

function parseStatBlockSkillKey(rawKey: string, seen: Set<Skill>): Skill {
  const id = skill(rawKey);
  if (seen.has(id)) {
    throw new RangeError(`Duplicate stat block skill entry: ${id}`);
  }
  seen.add(id);
  return id;
}

function parseStatBlockEntry(rawValue: StatBlockSkillValue): StatBlockSkillSpec {
  if (typeof rawValue === "number") {
    assertSafeInteger(rawValue, "bonus");
    return { bonus: rawValue };
  }
  assertSafeInteger(rawValue.bonus, "bonus");
  return {
    bonus: rawValue.bonus,
    ...(rawValue.defaultAbility !== undefined ? { defaultAbility: rawValue.defaultAbility } : {}),
    ...(rawValue.source !== undefined ? { source: rawValue.source } : {}),
  };
}

function resolveStatBlockAbility(
  id: Skill,
  defaultAbility: Ability | undefined,
): { readonly ability: Ability; readonly isCustom: boolean } {
  if (isStandardSkill(id)) {
    if (defaultAbility !== undefined) {
      throw new RangeError(`Cannot register standard skill as custom skill: ${id}`);
    }
    return { ability: defaultAbilityOf(id), isCustom: false };
  }
  if (defaultAbility === undefined) {
    throw new RangeError(`Custom skill requires defaultAbility: ${id}`);
  }
  return { ability: defaultAbility, isCustom: true };
}

export class Skills {
  readonly proficiencies: readonly SkillProficiencyEntry[];
  readonly customSkills: readonly CustomSkillEntry[];
  readonly defaultHalfProficiency: HalfProficiencyScope;
  readonly abilityBonuses: readonly SkillAbilityBonus[];
  readonly flatBonuses: readonly SkillFlatBonus[];
  readonly advantageSources: readonly SkillAdvantageEntry[];
  readonly disadvantageSources: readonly SkillAdvantageEntry[];
  readonly floors: readonly SkillFloorEntry[];
  readonly proficientFloors: readonly D20Floor[];

  constructor(init: SkillsInit) {
    this.proficiencies = normalizeProficiencies(init.proficiencies ?? []);
    this.customSkills = normalizeCustomSkills(init.customSkills ?? []);
    this.defaultHalfProficiency = init.defaultHalfProficiency ?? HalfProficiencyScope.NONE;
    this.abilityBonuses = freezeEntries(init.abilityBonuses, normalizeAbilityBonus);
    this.flatBonuses = normalizeFlatBonuses(init.flatBonuses ?? []);
    this.advantageSources = freezeEntries(init.advantageSources, (e) =>
      buildAdvantageEntry(e.skill, e.source),
    );
    this.disadvantageSources = freezeEntries(init.disadvantageSources, (e) =>
      buildAdvantageEntry(e.skill, e.source),
    );
    this.floors = freezeEntries(init.floors, (e) => buildSkillFloor(e.skill, e.minValue, e.source));
    this.proficientFloors = freezeEntries(init.proficientFloors, (e) =>
      buildProficientFloor(e.minValue, e.source),
    );
    Object.freeze(this);
  }

  static fromStatBlock(init: StatBlockSkillsInit): Skills {
    const entries = Object.entries(init.skills);
    if (entries.length === 0) return EMPTY_SKILLS;
    const defaultSource = init.source ?? DEFAULT_STAT_BLOCK_SOURCE;
    const seen = new Set<Skill>();
    const proficiencies: SkillProficiencyEntry[] = [];
    const customSkills: CustomSkillEntry[] = [];
    const flatBonuses: SkillFlatBonus[] = [];
    for (const [rawKey, rawValue] of entries) {
      const id = parseStatBlockSkillKey(rawKey, seen);
      const spec = parseStatBlockEntry(rawValue);
      const { ability, isCustom } = resolveStatBlockAbility(id, spec.defaultAbility);
      if (isCustom) customSkills.push({ skill: id, defaultAbility: ability });
      const { tier, residual } = decomposeStatBlockBonus(
        spec.bonus,
        init.abilities.modifier(ability),
        init.proficiencyBonus,
      );
      if (tier !== ProficiencyTier.NONE) proficiencies.push({ skill: id, tier });
      if (residual !== 0) {
        flatBonuses.push({ skill: id, value: residual, source: spec.source ?? defaultSource });
      }
    }
    return new Skills({ proficiencies, customSkills, flatBonuses });
  }

  proficiency(target: Skill): ProficiencyTier {
    const id = skill(target);
    const entry = this.proficiencies.find((item) => item.skill === id);
    if (entry !== undefined) {
      return entry.tier;
    }
    return this.defaultHalfProficiency === HalfProficiencyScope.SKILLS ||
      this.defaultHalfProficiency === HalfProficiencyScope.ALL_CHECKS
      ? ProficiencyTier.HALF
      : ProficiencyTier.NONE;
  }

  defaultAbility(target: Skill): Ability | undefined {
    const id = skill(target);
    if (isStandardSkill(id)) {
      return defaultAbilityOf(id);
    }
    return this.customSkills.find((item) => item.skill === id)?.defaultAbility;
  }

  withProficiency(
    target: Skill | readonly Skill[],
    tier: ProficiencyTier = ProficiencyTier.PROFICIENT,
  ): Skills {
    const targets = normalizeTargetSkills(target);
    if (targets.size === 0) {
      return this;
    }
    const next = applyProficiencies(this.proficiencies, targets, tier);
    return next !== undefined ? this.#with({ proficiencies: next }) : this;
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

  withDefaultHalfProficiency(scope: HalfProficiencyScope = HalfProficiencyScope.SKILLS): Skills {
    if (this.defaultHalfProficiency === scope) {
      return this;
    }
    return this.#with({ defaultHalfProficiency: scope });
  }

  withAbilityBonus(
    target: Skill,
    ability: Ability,
    options?: SkillAbilityBonusOptions,
  ): Skills {
    const entry: SkillAbilityBonus = {
      skill: target,
      ability,
      ...(options?.min !== undefined ? { min: options.min } : {}),
      ...(options?.source !== undefined ? { source: options.source } : {}),
    };
    return this.#with({ abilityBonuses: [...this.abilityBonuses, entry] });
  }

  plus(target: Skill, value: number, source?: string): Skills {
    return this.#addFlatBonus(target, value, 1, source);
  }

  minus(target: Skill, value: number, source?: string): Skills {
    return this.#addFlatBonus(target, value, -1, source);
  }

  withAdvantage(target: Skill | readonly Skill[], source?: string): Skills {
    const entries = this.#buildAdvantageEntries(target, source);
    return entries.length === 0 ? this : this.#with({ advantageSources: [...this.advantageSources, ...entries] });
  }

  withDisadvantage(target: Skill | readonly Skill[], source?: string): Skills {
    const entries = this.#buildAdvantageEntries(target, source);
    return entries.length === 0 ? this : this.#with({ disadvantageSources: [...this.disadvantageSources, ...entries] });
  }

  #buildAdvantageEntries(target: Skill | readonly Skill[], source?: string): readonly SkillAdvantageEntry[] {
    return [...normalizeTargetSkills(target)].map((entry) =>
      source !== undefined ? { skill: entry, source } : { skill: entry },
    );
  }

  withFloor(target: Skill, minValue: number, source?: string): Skills {
    return this.#with({
      floors: [...this.floors, source !== undefined ? { skill: target, minValue, source } : { skill: target, minValue }],
    });
  }

  withProficientFloor(minValue: number, source?: string): Skills {
    return this.#with({
      proficientFloors: [...this.proficientFloors, source !== undefined ? { minValue, source } : { minValue }],
    });
  }

  #addFlatBonus(target: Skill, value: number, sign: 1 | -1, source?: string): Skills {
    const id = skill(target);
    assertSafeInteger(value, "value");
    if (value === 0) {
      return this;
    }
    const entry: SkillFlatBonus =
      source !== undefined ? { skill: id, value: sign * value, source } : { skill: id, value: sign * value };
    return this.#with({ flatBonuses: [...this.flatBonuses, entry] });
  }

  #toInit(): SkillsInit {
    return {
      proficiencies: this.proficiencies,
      customSkills: this.customSkills,
      defaultHalfProficiency: this.defaultHalfProficiency,
      abilityBonuses: this.abilityBonuses,
      flatBonuses: this.flatBonuses,
      advantageSources: this.advantageSources,
      disadvantageSources: this.disadvantageSources,
      floors: this.floors,
      proficientFloors: this.proficientFloors,
    };
  }

  #with(patch: Partial<SkillsInit>): Skills {
    return new Skills({ ...this.#toInit(), ...patch });
  }
}

const EMPTY_SKILLS = new Skills({});

export function skills(): Skills {
  return EMPTY_SKILLS;
}
