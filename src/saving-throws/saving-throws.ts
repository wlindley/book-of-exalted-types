import type { Ability } from "../abilities/index.js";
import { assertSafeInteger } from "../internal/validation.js";
import {
  ALL_SAVES,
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

export interface SavingThrowsInit {
  readonly proficiencies?: readonly SaveProficiencyTarget[];
  readonly allSavesProficient?: boolean;
  readonly abilityBonuses?: readonly SaveAbilityBonus[];
  readonly flatBonuses?: readonly SaveFlatBonus[];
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
  const items = Array.isArray(target) ? target : [target as SaveProficiencyScope];
  let includeAll = false;
  const targets = new Set<SaveProficiencyTarget>();
  for (const item of items) {
    if (item === ALL_SAVES) {
      if (includeAll) throw new RangeError(`Duplicate saving throw proficiency: ${ALL_SAVES}`);
      includeAll = true;
    } else {
      if (targets.has(item)) throw new RangeError(`Duplicate saving throw proficiency: ${item}`);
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

export class SavingThrows {
  readonly proficiencies: readonly SaveProficiencyTarget[];
  readonly allSavesProficient: boolean;
  readonly abilityBonuses: readonly SaveAbilityBonus[];
  readonly flatBonuses: readonly SaveFlatBonus[];

  constructor(init: SavingThrowsInit = {}) {
    this.proficiencies = normalizeProficiencies(init.proficiencies ?? []);
    this.allSavesProficient = init.allSavesProficient ?? false;
    this.abilityBonuses = Object.freeze((init.abilityBonuses ?? []).map(normalizeAbilityBonus));
    this.flatBonuses = normalizeFlatBonuses(init.flatBonuses ?? []);
    Object.freeze(this);
  }

  proficient(target: SaveTarget): boolean {
    return this.allSavesProficient || this.proficiencies.includes(target);
  }

  withProficiency(
    target: SaveProficiencyScope | readonly SaveProficiencyScope[],
    proficient = true,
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

  #addFlatBonus(scope: SaveScope, value: number, sign: 1 | -1, source?: string): SavingThrows {
    assertSafeInteger(value, "value");
    if (value === 0) {
      return this;
    }
    return this.#with({
      flatBonuses: [...this.flatBonuses, buildFlatBonus(scope, sign * value, source)],
    });
  }

  #toInit(): SavingThrowsInit {
    return {
      proficiencies: this.proficiencies,
      allSavesProficient: this.allSavesProficient,
      abilityBonuses: this.abilityBonuses,
      flatBonuses: this.flatBonuses,
    };
  }

  #with(patch: Partial<SavingThrowsInit>): SavingThrows {
    return new SavingThrows({ ...this.#toInit(), ...patch });
  }
}

const EMPTY_SAVING_THROWS = new SavingThrows();

export function savingThrows(): SavingThrows {
  return EMPTY_SAVING_THROWS;
}
