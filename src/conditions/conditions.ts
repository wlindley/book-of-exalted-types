import { Condition, condition, type NonExhaustionCondition } from "./condition.js";

export interface ConditionEntryOptions {
  readonly source?: string;
  readonly originId?: string;
}

export interface ConditionEntry extends ConditionEntryOptions {
  readonly condition: NonExhaustionCondition;
}

export interface ConditionImmunityEntry {
  readonly condition: Condition;
  readonly source?: string;
}

export interface ConditionsInit {
  readonly entries?: readonly ConditionEntry[];
  readonly immunities?: readonly ConditionImmunityEntry[];
}

const INCAPACITATING: readonly Condition[] = Object.freeze([
  Condition.PARALYZED, Condition.PETRIFIED, Condition.STUNNED, Condition.UNCONSCIOUS,
]);

function normalizeNonExhaustion(value: NonExhaustionCondition): NonExhaustionCondition {
  const normalized = condition(value);
  if (normalized === Condition.EXHAUSTION) {
    throw new RangeError("Exhaustion must be tracked via exhaustion levels, not condition entries");
  }
  return normalized;
}

function freezeEntry(target: NonExhaustionCondition, options?: ConditionEntryOptions): ConditionEntry {
  const normalized = normalizeNonExhaustion(target);
  const result: { condition: NonExhaustionCondition; source?: string; originId?: string } = { condition: normalized };
  if (options?.source !== undefined) result.source = options.source;
  if (options?.originId !== undefined) {
    if (options.originId.trim().length === 0) throw new RangeError("originId must be a non-empty string");
    result.originId = options.originId;
  }
  return Object.freeze(result);
}

function freezeImmunity(entry: ConditionImmunityEntry): ConditionImmunityEntry {
  const normalized = condition(entry.condition);
  return Object.freeze(
    entry.source !== undefined ? { condition: normalized, source: entry.source } : { condition: normalized },
  );
}

function sameEntry(a: ConditionEntry, b: ConditionEntry): boolean {
  return a.condition === b.condition && a.source === b.source && a.originId === b.originId;
}

function sameImmunity(a: ConditionImmunityEntry, b: ConditionImmunityEntry): boolean {
  return a.condition === b.condition && a.source === b.source;
}

function hasExplicitImmunity(immunities: readonly ConditionImmunityEntry[], target: Condition): boolean {
  return immunities.some((entry) => entry.condition === target);
}

function dedupeImmunities(entries?: readonly ConditionImmunityEntry[]): readonly ConditionImmunityEntry[] {
  const result: ConditionImmunityEntry[] = [];
  for (const raw of entries ?? []) {
    const frozen = freezeImmunity(raw);
    if (!result.some((existing) => sameImmunity(existing, frozen))) result.push(frozen);
  }
  return Object.freeze(result);
}

function buildEntries(
  entries: readonly ConditionEntry[] | undefined,
  immunities: readonly ConditionImmunityEntry[],
): readonly ConditionEntry[] {
  const result: ConditionEntry[] = [];
  for (const raw of entries ?? []) {
    const frozen = freezeEntry(raw.condition, raw);
    if (!result.some((existing) => sameEntry(existing, frozen))) result.push(frozen);
  }
  const unconsciousActive =
    result.some((e) => e.condition === Condition.UNCONSCIOUS) &&
    !hasExplicitImmunity(immunities, Condition.UNCONSCIOUS);
  if (
    unconsciousActive &&
    !hasExplicitImmunity(immunities, Condition.PRONE) &&
    !result.some((e) => e.condition === Condition.PRONE)
  ) {
    result.push(Object.freeze({ condition: Condition.PRONE }));
  }
  return Object.freeze(result);
}

function matchesFilter(entry: ConditionEntry, target: NonExhaustionCondition, options?: ConditionEntryOptions): boolean {
  if (entry.condition !== target) return false;
  if (options?.source !== undefined && entry.source !== options.source) return false;
  return options?.originId === undefined || entry.originId === options.originId;
}

function toConditionList(target: Condition | readonly Condition[]): readonly Condition[] {
  return typeof target === "string" ? [target] : target;
}

export class Conditions {
  readonly entries: readonly ConditionEntry[];
  readonly immunities: readonly ConditionImmunityEntry[];

  constructor(init?: ConditionsInit) {
    this.immunities = dedupeImmunities(init?.immunities);
    this.entries = buildEntries(init?.entries, this.immunities);
    Object.freeze(this);
  }

  isImmuneTo(target: Condition): boolean {
    const normalized = condition(target);
    if (hasExplicitImmunity(this.immunities, normalized)) return true;
    return normalized === Condition.POISONED && this.has(Condition.PETRIFIED);
  }

  has(target: Condition): boolean {
    const normalized = condition(target);
    if (this.isImmuneTo(normalized)) return false;
    if (this.entries.some((entry) => entry.condition === normalized)) return true;
    return normalized === Condition.INCAPACITATED && INCAPACITATING.some((cond) => this.has(cond));
  }

  get effectiveConditions(): readonly Condition[] {
    const seen = new Set<Condition>();
    for (const entry of this.entries) {
      if (!this.isImmuneTo(entry.condition)) seen.add(entry.condition);
    }
    if (this.has(Condition.INCAPACITATED)) seen.add(Condition.INCAPACITATED);
    return Object.freeze([...seen]);
  }

  withCondition(target: NonExhaustionCondition, sourceOrOptions?: string | ConditionEntryOptions): Conditions {
    const options = typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
    const entry = freezeEntry(target, options);
    if (this.isImmuneTo(entry.condition)) return this;
    if (this.entries.some((existing) => sameEntry(existing, entry))) return this;
    return new Conditions({ entries: [...this.entries, entry], immunities: this.immunities });
  }

  withoutCondition(target: NonExhaustionCondition, sourceOrOptions?: string | ConditionEntryOptions): Conditions {
    const options = typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
    const normalized = normalizeNonExhaustion(target);
    const next = this.entries.filter((entry) => !matchesFilter(entry, normalized, options));
    if (next.length === this.entries.length) return this;
    const candidate = new Conditions({ entries: next, immunities: this.immunities });
    return candidate.entries.length === this.entries.length &&
      candidate.entries.every((e) => this.entries.some((o) => sameEntry(o, e)))
      ? this
      : candidate;
  }

  withImmunity(target: Condition | readonly Condition[], source?: string): Conditions {
    const list = toConditionList(target);
    if (list.length === 0) return this;
    const additions = list.map((cond) =>
      freezeImmunity(source !== undefined ? { condition: cond, source } : { condition: cond }),
    );
    const next = dedupeImmunities([...this.immunities, ...additions]);
    return next.length === this.immunities.length ? this : new Conditions({ entries: this.entries, immunities: next });
  }

  withoutImmunity(target: Condition | readonly Condition[], source?: string): Conditions {
    const list = toConditionList(target);
    if (list.length === 0) return this;
    const targets = new Set(list.map(condition));
    const next = this.immunities.filter(
      (entry) => !(targets.has(entry.condition) && (source === undefined || entry.source === source)),
    );
    return next.length === this.immunities.length ? this : new Conditions({ entries: this.entries, immunities: next });
  }
}

const EMPTY_CONDITIONS = new Conditions();

export function conditions(): Conditions {
  return EMPTY_CONDITIONS;
}
