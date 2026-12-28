import {
  ALL_SAVES,
  type SaveProficiencyScope,
  type SaveProficiencyTarget,
  type SaveTarget,
} from "./scope.js";

export interface SavingThrowsInit {
  readonly proficiencies?: readonly SaveProficiencyTarget[];
  readonly allSavesProficient?: boolean;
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

export class SavingThrows {
  readonly proficiencies: readonly SaveProficiencyTarget[];
  readonly allSavesProficient: boolean;

  constructor(init: SavingThrowsInit = {}) {
    this.proficiencies = normalizeProficiencies(init.proficiencies ?? []);
    this.allSavesProficient = init.allSavesProficient ?? false;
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

  #toInit(): SavingThrowsInit {
    return {
      proficiencies: this.proficiencies,
      allSavesProficient: this.allSavesProficient,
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
