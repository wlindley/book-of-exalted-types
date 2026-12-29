import { DamageType, damageType } from "../damage/index.js";

export const ALL_DAMAGE = "all" as const;
export type DamageDefenseScope = DamageType | typeof ALL_DAMAGE;

export interface DamageDefenseOptions {
  readonly source?: string;
}

export interface DamageDefenseEntry {
  readonly scope: DamageDefenseScope;
  readonly source?: string;
}

export interface DamageDefensesInit {
  readonly immunities?: readonly DamageDefenseEntry[];
  readonly resistances?: readonly DamageDefenseEntry[];
  readonly vulnerabilities?: readonly DamageDefenseEntry[];
}

export function normalizeDefenseScope(scope: DamageDefenseScope): DamageDefenseScope {
  return scope === ALL_DAMAGE ? ALL_DAMAGE : damageType(scope);
}

export function normalizeUniqueDefenseScopes(
  scope: DamageDefenseScope | readonly DamageDefenseScope[],
): readonly DamageDefenseScope[] {
  if (!Array.isArray(scope)) return [normalizeDefenseScope(scope as DamageDefenseScope)];
  const seen = new Set<DamageDefenseScope>();
  const result: DamageDefenseScope[] = [];
  for (const item of scope) {
    const normalized = normalizeDefenseScope(item);
    if (seen.has(normalized)) throw new RangeError(`Duplicate damage defense scope: ${normalized}`);
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function freezeEntry(entry: DamageDefenseEntry): DamageDefenseEntry {
  const scope = normalizeDefenseScope(entry.scope);
  return Object.freeze(entry.source !== undefined ? { scope, source: entry.source } : { scope });
}

function buildEntries(
  scope: DamageDefenseScope | readonly DamageDefenseScope[],
  options?: DamageDefenseOptions,
): readonly DamageDefenseEntry[] {
  return normalizeUniqueDefenseScopes(scope).map((item) =>
    freezeEntry(options?.source !== undefined ? { scope: item, source: options.source } : { scope: item }),
  );
}

export class DamageDefenses {
  readonly immunities: readonly DamageDefenseEntry[];
  readonly resistances: readonly DamageDefenseEntry[];
  readonly vulnerabilities: readonly DamageDefenseEntry[];

  constructor(init: DamageDefensesInit = {}) {
    this.immunities = Object.freeze((init.immunities ?? []).map(freezeEntry));
    this.resistances = Object.freeze((init.resistances ?? []).map(freezeEntry));
    this.vulnerabilities = Object.freeze((init.vulnerabilities ?? []).map(freezeEntry));
    Object.freeze(this);
  }

  #with(patch: Partial<DamageDefensesInit>): DamageDefenses {
    return new DamageDefenses({
      immunities: patch.immunities ?? this.immunities,
      resistances: patch.resistances ?? this.resistances,
      vulnerabilities: patch.vulnerabilities ?? this.vulnerabilities,
    });
  }

  withImmunity(scope: DamageDefenseScope | readonly DamageDefenseScope[], options?: DamageDefenseOptions): DamageDefenses {
    const additions = buildEntries(scope, options);
    return additions.length === 0 ? this : this.#with({ immunities: [...this.immunities, ...additions] });
  }

  withResistance(scope: DamageDefenseScope | readonly DamageDefenseScope[], options?: DamageDefenseOptions): DamageDefenses {
    const additions = buildEntries(scope, options);
    return additions.length === 0 ? this : this.#with({ resistances: [...this.resistances, ...additions] });
  }

  withVulnerability(scope: DamageDefenseScope | readonly DamageDefenseScope[], options?: DamageDefenseOptions): DamageDefenses {
    const additions = buildEntries(scope, options);
    return additions.length === 0 ? this : this.#with({ vulnerabilities: [...this.vulnerabilities, ...additions] });
  }
}

const EMPTY_DAMAGE_DEFENSES = new DamageDefenses();
const OBJECT_DEFAULT_DEFENSES = EMPTY_DAMAGE_DEFENSES.withImmunity([DamageType.POISON, DamageType.PSYCHIC]);

export function damageDefenses(): DamageDefenses {
  return EMPTY_DAMAGE_DEFENSES;
}

export function objectDefenses(): DamageDefenses {
  return OBJECT_DEFAULT_DEFENSES;
}
