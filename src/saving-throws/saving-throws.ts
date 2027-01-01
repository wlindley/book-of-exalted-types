import { Ability, type AbilityScores, type ProficiencyBonus } from "../abilities/index.js";
import { assertD20Face, assertIntegerInRange, assertSafeInteger } from "../internal/validation.js";
import {
  ALL_SAVES,
  CONCENTRATION_SAVE,
  type SaveProficiencyScope,
  type SaveProficiencyTarget,
  type SaveScope,
  type SaveTarget,
} from "./scope.js";

export interface SaveAbilityBonusOptions {
  readonly min?: number;
  readonly source?: string;
}

export interface SaveAbilityBonus {
  readonly scope: SaveScope;
  readonly ability: Ability;
  readonly min?: number;
  readonly source?: string;
}

export interface SaveFlatBonus {
  readonly scope: SaveScope;
  readonly value: number;
  readonly source?: string;
}

export interface SaveAdvantageEntry {
  readonly scope: SaveScope;
  readonly source?: string;
}

export interface SaveFloorEntry {
  readonly scope: SaveScope;
  readonly minValue: number;
  readonly source?: string;
}

export interface DeathSaveCriticalFace {
  readonly minFace: number;
  readonly source?: string;
}

export interface SavingThrowsInit {
  readonly proficiencies?: readonly SaveProficiencyTarget[];
  readonly allSavesProficient?: boolean;
  readonly abilityBonuses?: readonly SaveAbilityBonus[];
  readonly flatBonuses?: readonly SaveFlatBonus[];
  readonly advantageSources?: readonly SaveAdvantageEntry[];
  readonly disadvantageSources?: readonly SaveAdvantageEntry[];
  readonly floors?: readonly SaveFloorEntry[];
  readonly deathSaveCriticalFaces?: readonly DeathSaveCriticalFace[];
}

function normalizeProficiencies(
  entries: readonly SaveProficiencyTarget[],
): readonly SaveProficiencyTarget[] {
  const seen = new Set<SaveProficiencyTarget>();
  for (const entry of entries) {
    if (seen.has(entry)) {
      throw new RangeError(`Duplicate saving throw proficiency: ${entry}`);
    }
    seen.add(entry);
  }
  return Object.freeze([...entries]);
}

function normalizeProficiencyScopes(
  target: SaveProficiencyScope | readonly SaveProficiencyScope[],
): { readonly includeAll: boolean; readonly targets: ReadonlySet<SaveProficiencyTarget> } {
  const items = typeof target === "string" ? [target] : target;
  let includeAll = false;
  const targets = new Set<SaveProficiencyTarget>();
  for (const item of items) {
    if (item === ALL_SAVES) {
      includeAll = true;
    } else {
      targets.add(item);
    }
  }
  return { includeAll, targets };
}

function updateProficiencyList(
  current: readonly SaveProficiencyTarget[],
  targets: ReadonlySet<SaveProficiencyTarget>,
  proficient: boolean,
): readonly SaveProficiencyTarget[] | undefined {
  if (targets.size === 0) return undefined;
  if (!proficient) {
    const next = current.filter((entry) => !targets.has(entry));
    return next.length !== current.length ? next : undefined;
  }
  const additions = [...targets].filter((entry) => !current.includes(entry));
  return additions.length > 0 ? [...current, ...additions] : undefined;
}

function normalizeAbilityBonus(entry: SaveAbilityBonus): SaveAbilityBonus {
  const result: { scope: SaveScope; ability: Ability; min?: number; source?: string } = {
    scope: entry.scope,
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

function buildFlatBonus(scope: SaveScope, value: number, source?: string): SaveFlatBonus {
  return Object.freeze(source !== undefined ? { scope, value, source } : { scope, value });
}

function normalizeFlatBonuses(entries: readonly SaveFlatBonus[]): readonly SaveFlatBonus[] {
  const normalized: SaveFlatBonus[] = [];
  for (const entry of entries) {
    assertSafeInteger(entry.value, "value");
    if (entry.value !== 0) {
      normalized.push(buildFlatBonus(entry.scope, entry.value, entry.source));
    }
  }
  return Object.freeze(normalized);
}

function buildAdvantageEntry(scope: SaveScope, source?: string): SaveAdvantageEntry {
  return Object.freeze(source !== undefined ? { scope, source } : { scope });
}

function normalizeUniqueScopes(scope: SaveScope | readonly SaveScope[]): readonly SaveScope[] {
  const items = typeof scope === "string" ? [scope] : scope;
  return [...new Set(items)];
}

function optionalSource(source: string | undefined): { readonly source?: string } {
  return source !== undefined ? { source } : {};
}

function buildFloorEntry(scope: SaveScope, minValue: number, source?: string): SaveFloorEntry {
  assertD20Face(minValue, "minValue");
  return Object.freeze(source !== undefined ? { scope, minValue, source } : { scope, minValue });
}

function buildCriticalFaceEntry(minFace: number, source?: string): DeathSaveCriticalFace {
  assertIntegerInRange(minFace, 2, 20, "minFace");
  return Object.freeze(source !== undefined ? { minFace, source } : { minFace });
}

export interface StatBlockSavingThrowSpec {
  readonly bonus: number;
  readonly source?: string;
}

export type StatBlockSavingThrowValue = number | StatBlockSavingThrowSpec;

export type StatBlockSavingThrowsMap = Readonly<
  Partial<Record<Ability, StatBlockSavingThrowValue>>
>;

export interface StatBlockSavingThrowsInit {
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly savingThrows: StatBlockSavingThrowsMap;
  readonly source?: string;
}

const DEFAULT_STAT_BLOCK_SOURCE = "Stat Block";

function parseStatBlockEntry(rawValue: StatBlockSavingThrowValue): StatBlockSavingThrowSpec {
  if (typeof rawValue === "number") {
    assertSafeInteger(rawValue, "bonus");
    return { bonus: rawValue };
  }
  assertSafeInteger(rawValue.bonus, "bonus");
  return rawValue.source !== undefined
    ? { bonus: rawValue.bonus, source: rawValue.source }
    : { bonus: rawValue.bonus };
}

function decomposeStatBlockBonus(
  bonus: number,
  modifier: number,
  proficiencyBonus: ProficiencyBonus,
): { readonly proficient: boolean; readonly residual: number } {
  const delta = BigInt(bonus) - BigInt(modifier);
  const pb = BigInt(proficiencyBonus.value);
  const proficient = pb > 0n && delta >= pb;
  const residual = Number(proficient ? delta - pb : delta);
  assertSafeInteger(residual, "residual");
  return { proficient, residual };
}

export class SavingThrows {
  readonly proficiencies: readonly SaveProficiencyTarget[];
  readonly allSavesProficient: boolean;
  readonly abilityBonuses: readonly SaveAbilityBonus[];
  readonly flatBonuses: readonly SaveFlatBonus[];
  readonly advantageSources: readonly SaveAdvantageEntry[];
  readonly disadvantageSources: readonly SaveAdvantageEntry[];
  readonly floors: readonly SaveFloorEntry[];
  readonly deathSaveCriticalFaces: readonly DeathSaveCriticalFace[];

  constructor(init: SavingThrowsInit) {
    this.proficiencies = normalizeProficiencies(init.proficiencies ?? []);
    this.allSavesProficient = init.allSavesProficient ?? false;
    this.abilityBonuses = Object.freeze((init.abilityBonuses ?? []).map(normalizeAbilityBonus));
    this.flatBonuses = normalizeFlatBonuses(init.flatBonuses ?? []);
    this.advantageSources = Object.freeze(
      (init.advantageSources ?? []).map((e) => buildAdvantageEntry(e.scope, e.source)),
    );
    this.disadvantageSources = Object.freeze(
      (init.disadvantageSources ?? []).map((e) => buildAdvantageEntry(e.scope, e.source)),
    );
    this.floors = Object.freeze(
      (init.floors ?? []).map((e) => buildFloorEntry(e.scope, e.minValue, e.source)),
    );
    this.deathSaveCriticalFaces = Object.freeze(
      (init.deathSaveCriticalFaces ?? []).map((e) => buildCriticalFaceEntry(e.minFace, e.source)),
    );
    Object.freeze(this);
  }

  get deathSaveCriticalFace(): DeathSaveCriticalFace | undefined {
    let lowest: DeathSaveCriticalFace | undefined;
    for (const entry of this.deathSaveCriticalFaces) {
      if (lowest === undefined || entry.minFace < lowest.minFace) lowest = entry;
    }
    return lowest;
  }

  static fromStatBlock(init: StatBlockSavingThrowsInit): SavingThrows {
    const entries = Object.entries(init.savingThrows) as [Ability, StatBlockSavingThrowValue][];
    if (entries.length === 0) return EMPTY_SAVING_THROWS;
    const defaultSource = init.source ?? DEFAULT_STAT_BLOCK_SOURCE;
    const proficiencies: Ability[] = [];
    const flatBonuses: SaveFlatBonus[] = [];
    for (const [ability, rawValue] of entries) {
      const spec = parseStatBlockEntry(rawValue);
      const { proficient, residual } = decomposeStatBlockBonus(
        spec.bonus,
        init.abilities.modifier(ability),
        init.proficiencyBonus,
      );
      if (proficient) proficiencies.push(ability);
      if (residual !== 0) {
        flatBonuses.push({ scope: ability, value: residual, source: spec.source ?? defaultSource });
      }
    }
    return new SavingThrows({ proficiencies, flatBonuses });
  }

  proficient(target: SaveTarget): boolean {
    const proficiencyTarget: SaveProficiencyTarget =
      target === CONCENTRATION_SAVE ? Ability.CON : target;
    return this.allSavesProficient || this.proficiencies.includes(proficiencyTarget);
  }

  withProficiency(
    target: SaveProficiencyScope | readonly SaveProficiencyScope[],
  ): SavingThrows {
    return this.#updateProficiency(target, true);
  }

  withoutProficiency(
    target: SaveProficiencyScope | readonly SaveProficiencyScope[],
  ): SavingThrows {
    return this.#updateProficiency(target, false);
  }

  #updateProficiency(
    target: SaveProficiencyScope | readonly SaveProficiencyScope[],
    proficient: boolean,
  ): SavingThrows {
    const { includeAll, targets } = normalizeProficiencyScopes(target);
    const nextAll = includeAll ? proficient : this.allSavesProficient;
    const nextList = updateProficiencyList(this.proficiencies, targets, proficient);
    if (nextAll === this.allSavesProficient && nextList === undefined) {
      return this;
    }
    return this.#with({
      allSavesProficient: nextAll,
      ...(nextList !== undefined ? { proficiencies: nextList } : {}),
    });
  }

  withAbilityBonus(
    scope: SaveScope,
    ability: Ability,
    options?: SaveAbilityBonusOptions,
  ): SavingThrows {
    const entry: SaveAbilityBonus = {
      scope,
      ability,
      ...(options?.min !== undefined ? { min: options.min } : {}),
      ...(options?.source !== undefined ? { source: options.source } : {}),
    };
    return this.#with({ abilityBonuses: [...this.abilityBonuses, entry] });
  }

  plus(scope: SaveScope, value: number, source?: string): SavingThrows {
    return this.#addFlatBonus(scope, value, 1, source);
  }

  minus(scope: SaveScope, value: number, source?: string): SavingThrows {
    return this.#addFlatBonus(scope, value, -1, source);
  }

  withAdvantage(scope: SaveScope | readonly SaveScope[], source?: string): SavingThrows {
    const scopes = normalizeUniqueScopes(scope);
    if (scopes.length === 0) return this;
    const src = optionalSource(source);
    return this.#with({
      advantageSources: [...this.advantageSources, ...scopes.map((entry) => ({ scope: entry, ...src }))],
    });
  }

  withDisadvantage(scope: SaveScope | readonly SaveScope[], source?: string): SavingThrows {
    const scopes = normalizeUniqueScopes(scope);
    if (scopes.length === 0) return this;
    const src = optionalSource(source);
    return this.#with({
      disadvantageSources: [...this.disadvantageSources, ...scopes.map((entry) => ({ scope: entry, ...src }))],
    });
  }

  withFloor(scope: SaveScope, minValue: number, source?: string): SavingThrows {
    return this.#with({ floors: [...this.floors, { scope, minValue, ...optionalSource(source) }] });
  }

  withDeathSaveCriticalFace(minFace: number, source?: string): SavingThrows {
    return this.#with({
      deathSaveCriticalFaces: [...this.deathSaveCriticalFaces, { minFace, ...optionalSource(source) }],
    });
  }

  #addFlatBonus(scope: SaveScope, value: number, sign: 1 | -1, source?: string): SavingThrows {
    assertSafeInteger(value, "value");
    if (value === 0) {
      return this;
    }
    return this.#with({
      flatBonuses: [...this.flatBonuses, { scope, value: sign * value, ...optionalSource(source) }],
    });
  }

  #toInit(): SavingThrowsInit {
    return {
      proficiencies: this.proficiencies,
      allSavesProficient: this.allSavesProficient,
      abilityBonuses: this.abilityBonuses,
      flatBonuses: this.flatBonuses,
      advantageSources: this.advantageSources,
      disadvantageSources: this.disadvantageSources,
      floors: this.floors,
      deathSaveCriticalFaces: this.deathSaveCriticalFaces,
    };
  }

  #with(patch: Partial<SavingThrowsInit>): SavingThrows {
    return new SavingThrows({ ...this.#toInit(), ...patch });
  }
}

const EMPTY_SAVING_THROWS = new SavingThrows({});

export function savingThrows(): SavingThrows {
  return EMPTY_SAVING_THROWS;
}
