import type { Ability } from "../abilities/index.js";

export interface SavingThrowsInit {
  readonly proficiencies?: readonly Ability[];
}

function normalizeProficiencies(entries: readonly Ability[]): readonly Ability[] {
  const seen = new Set<Ability>();
  for (const entry of entries) {
    if (seen.has(entry)) {
      throw new RangeError(`Duplicate saving throw proficiency: ${entry}`);
    }
    seen.add(entry);
  }
  return Object.freeze([...entries]);
}

function normalizeTargets(target: Ability | readonly Ability[]): ReadonlySet<Ability> {
  if (!Array.isArray(target)) {
    return new Set([target as Ability]);
  }
  const seen = new Set<Ability>();
  for (const entry of target) {
    if (seen.has(entry)) {
      throw new RangeError(`Duplicate saving throw proficiency: ${entry}`);
    }
    seen.add(entry);
  }
  return seen;
}

export class SavingThrows {
  readonly proficiencies: readonly Ability[];

  constructor(init: SavingThrowsInit = {}) {
    this.proficiencies = normalizeProficiencies(init.proficiencies ?? []);
    Object.freeze(this);
  }

  proficient(ability: Ability): boolean {
    return this.proficiencies.includes(ability);
  }

  withProficiency(target: Ability | readonly Ability[], proficient = true): SavingThrows {
    const targets = normalizeTargets(target);
    if (targets.size === 0) return this;
    const next = proficient
      ? [...this.proficiencies, ...[...targets].filter((a) => !this.proficiencies.includes(a))]
      : this.proficiencies.filter((a) => !targets.has(a));
    return next.length !== this.proficiencies.length ? this.#with({ proficiencies: next }) : this;
  }

  #toInit(): SavingThrowsInit {
    return { proficiencies: this.proficiencies };
  }

  #with(patch: Partial<SavingThrowsInit>): SavingThrows {
    return new SavingThrows({ ...this.#toInit(), ...patch });
  }
}

const EMPTY_SAVING_THROWS = new SavingThrows();

export function savingThrows(): SavingThrows {
  return EMPTY_SAVING_THROWS;
}
