import { DamageType, damageTag, damageType, type DamageTag } from "../damage/index.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";

export const ALL_DAMAGE = "all" as const;
export type DamageDefenseScope = DamageType | typeof ALL_DAMAGE;

export interface DamageDefenseOptions {
  readonly requireTags?: readonly DamageTag[];
  readonly excludeTags?: readonly DamageTag[];
  readonly source?: string;
}

export interface DamageDefenseEntry extends DamageDefenseOptions {
  readonly scope: DamageDefenseScope;
}

export interface DamageAdjustmentEntry extends DamageDefenseOptions {
  readonly scopes: readonly DamageDefenseScope[];
  readonly value: number;
}

export interface DamageThreshold {
  readonly value: number;
  readonly source?: string;
}

export interface DamageDefensesInit {
  readonly immunities?: readonly DamageDefenseEntry[];
  readonly resistances?: readonly DamageDefenseEntry[];
  readonly vulnerabilities?: readonly DamageDefenseEntry[];
  readonly adjustments?: readonly DamageAdjustmentEntry[];
  readonly damageThreshold?: DamageThreshold | undefined;
}

function normalizeDefenseScope(scope: DamageDefenseScope): DamageDefenseScope {
  return scope === ALL_DAMAGE ? ALL_DAMAGE : damageType(scope);
}

function normalizeUniqueDefenseScopes(
  scope: DamageDefenseScope | readonly DamageDefenseScope[],
): readonly DamageDefenseScope[] {
  if (typeof scope === "string") return [normalizeDefenseScope(scope)];
  return [...new Set(scope.map(normalizeDefenseScope))];
}

function normalizeDefenseOptions(
  sourceOrOptions?: string | DamageDefenseOptions,
): DamageDefenseOptions | undefined {
  return typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
}

function normalizeTagOptions(options?: DamageDefenseOptions): DamageDefenseOptions {
  const requireTags = options?.requireTags ? Object.freeze([...new Set(options.requireTags.map(damageTag))]) : undefined;
  const excludeTags = options?.excludeTags ? Object.freeze([...new Set(options.excludeTags.map(damageTag))]) : undefined;
  if (requireTags !== undefined && excludeTags !== undefined) {
    for (const tag of requireTags) {
      if (excludeTags.includes(tag)) throw new RangeError(`Tag cannot be both required and excluded: ${tag}`);
    }
  }
  const result: { requireTags?: readonly DamageTag[]; excludeTags?: readonly DamageTag[]; source?: string } = {};
  if (requireTags !== undefined && requireTags.length > 0) result.requireTags = requireTags;
  if (excludeTags !== undefined && excludeTags.length > 0) result.excludeTags = excludeTags;
  if (options?.source !== undefined) result.source = options.source;
  return result;
}

function freezeEntry(entry: DamageDefenseEntry): DamageDefenseEntry {
  return Object.freeze({ scope: normalizeDefenseScope(entry.scope), ...normalizeTagOptions(entry) });
}

function freezeAdjustment(entry: DamageAdjustmentEntry): DamageAdjustmentEntry | undefined {
  assertSafeInteger(entry.value, "value");
  const scopes = Object.freeze(normalizeUniqueDefenseScopes(entry.scopes));
  const tagOpts = normalizeTagOptions(entry);
  if (scopes.length === 0 || entry.value === 0) return undefined;
  return Object.freeze({ scopes, value: entry.value, ...tagOpts });
}

function freezeThreshold(threshold: DamageThreshold | undefined): DamageThreshold | undefined {
  if (threshold === undefined) return undefined;
  assertSafeIntegerAtLeast(threshold.value, 1, "damageThreshold");
  return Object.freeze(threshold.source !== undefined ? { value: threshold.value, source: threshold.source } : { value: threshold.value });
}

function buildEntries(
  scope: DamageDefenseScope | readonly DamageDefenseScope[],
  sourceOrOptions?: string | DamageDefenseOptions,
): readonly DamageDefenseEntry[] {
  const opts = normalizeTagOptions(normalizeDefenseOptions(sourceOrOptions));
  return normalizeUniqueDefenseScopes(scope).map((item) => ({ scope: item, ...opts }));
}

export class DamageDefenses {
  readonly immunities: readonly DamageDefenseEntry[];
  readonly resistances: readonly DamageDefenseEntry[];
  readonly vulnerabilities: readonly DamageDefenseEntry[];
  readonly adjustments: readonly DamageAdjustmentEntry[];
  readonly damageThreshold: DamageThreshold | undefined;

  constructor(init: DamageDefensesInit) {
    this.immunities = Object.freeze((init.immunities ?? []).map(freezeEntry));
    this.resistances = Object.freeze((init.resistances ?? []).map(freezeEntry));
    this.vulnerabilities = Object.freeze((init.vulnerabilities ?? []).map(freezeEntry));
    this.adjustments = Object.freeze((init.adjustments ?? []).map(freezeAdjustment).filter((e): e is DamageAdjustmentEntry => e !== undefined));
    this.damageThreshold = freezeThreshold(init.damageThreshold);
    Object.freeze(this);
  }

  #with(patch: Partial<DamageDefensesInit>): DamageDefenses {
    return new DamageDefenses({
      immunities: patch.immunities ?? this.immunities,
      resistances: patch.resistances ?? this.resistances,
      vulnerabilities: patch.vulnerabilities ?? this.vulnerabilities,
      adjustments: patch.adjustments ?? this.adjustments,
      damageThreshold: "damageThreshold" in patch ? patch.damageThreshold : this.damageThreshold,
    });
  }

  withImmunity(scope: DamageDefenseScope | readonly DamageDefenseScope[], sourceOrOptions?: string | DamageDefenseOptions): DamageDefenses {
    const additions = buildEntries(scope, sourceOrOptions);
    return additions.length === 0 ? this : this.#with({ immunities: [...this.immunities, ...additions] });
  }

  withResistance(scope: DamageDefenseScope | readonly DamageDefenseScope[], sourceOrOptions?: string | DamageDefenseOptions): DamageDefenses {
    const additions = buildEntries(scope, sourceOrOptions);
    return additions.length === 0 ? this : this.#with({ resistances: [...this.resistances, ...additions] });
  }

  withVulnerability(scope: DamageDefenseScope | readonly DamageDefenseScope[], sourceOrOptions?: string | DamageDefenseOptions): DamageDefenses {
    const additions = buildEntries(scope, sourceOrOptions);
    return additions.length === 0 ? this : this.#with({ vulnerabilities: [...this.vulnerabilities, ...additions] });
  }

  plus(scope: DamageDefenseScope | readonly DamageDefenseScope[], value: number, sourceOrOptions?: string | DamageDefenseOptions): DamageDefenses {
    assertSafeInteger(value, "value");
    const scopes = normalizeUniqueDefenseScopes(scope);
    const tagOpts = normalizeTagOptions(normalizeDefenseOptions(sourceOrOptions));
    if (scopes.length === 0 || value === 0) return this;
    return this.#with({ adjustments: [...this.adjustments, { scopes, value, ...tagOpts }] });
  }

  minus(scope: DamageDefenseScope | readonly DamageDefenseScope[], value: number, sourceOrOptions?: string | DamageDefenseOptions): DamageDefenses {
    assertSafeInteger(value, "value");
    return this.plus(scope, -value, sourceOrOptions);
  }

  withDamageThreshold(value: number, source?: string): DamageDefenses {
    if (this.damageThreshold?.value === value && this.damageThreshold.source === source) return this;
    return this.#with({ damageThreshold: source !== undefined ? { value, source } : { value } });
  }

  withoutDamageThreshold(): DamageDefenses {
    return this.damageThreshold === undefined ? this : this.#with({ damageThreshold: undefined });
  }
}

const EMPTY_DAMAGE_DEFENSES = new DamageDefenses({});
const OBJECT_DEFAULT_DEFENSES = EMPTY_DAMAGE_DEFENSES.withImmunity([DamageType.POISON, DamageType.PSYCHIC]);

export function damageDefenses(): DamageDefenses {
  return EMPTY_DAMAGE_DEFENSES;
}

export function objectDefenses(): DamageDefenses {
  return OBJECT_DEFAULT_DEFENSES;
}
