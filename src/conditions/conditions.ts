import { Condition, condition, type NonExhaustionCondition } from "./condition.js";

export interface ConditionEntryOptions {
  readonly source?: string;
  readonly originId?: string;
}

export interface ConditionEntry extends ConditionEntryOptions {
  readonly condition: NonExhaustionCondition;
}

export interface ConditionsInit {
  readonly entries?: readonly ConditionEntry[];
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

function sameEntry(a: ConditionEntry, b: ConditionEntry): boolean {
  return a.condition === b.condition && a.source === b.source && a.originId === b.originId;
}

function buildEntries(entries?: readonly ConditionEntry[]): readonly ConditionEntry[] {
  const result: ConditionEntry[] = [];
  for (const raw of entries ?? []) {
    const frozen = freezeEntry(raw.condition, raw);
    if (!result.some((existing) => sameEntry(existing, frozen))) result.push(frozen);
  }
  if (result.some((e) => e.condition === Condition.UNCONSCIOUS) && !result.some((e) => e.condition === Condition.PRONE)) {
    result.push(Object.freeze({ condition: Condition.PRONE }));
  }
  return Object.freeze(result);
}

function matchesFilter(entry: ConditionEntry, target: NonExhaustionCondition, options?: ConditionEntryOptions): boolean {
  if (entry.condition !== target) return false;
  if (options?.source !== undefined && entry.source !== options.source) return false;
  return options?.originId === undefined || entry.originId === options.originId;
}

export class Conditions {
  readonly entries: readonly ConditionEntry[];

  constructor(init?: ConditionsInit) {
    this.entries = buildEntries(init?.entries);
    Object.freeze(this);
  }

  has(target: Condition): boolean {
    const normalized = condition(target);
    if (this.entries.some((entry) => entry.condition === normalized)) return true;
    return normalized === Condition.INCAPACITATED && INCAPACITATING.some((cond) => this.has(cond));
  }

  get effectiveConditions(): readonly Condition[] {
    const seen = new Set<Condition>(this.entries.map((entry) => entry.condition));
    if (this.has(Condition.INCAPACITATED)) seen.add(Condition.INCAPACITATED);
    return Object.freeze([...seen]);
  }

  withCondition(target: NonExhaustionCondition, sourceOrOptions?: string | ConditionEntryOptions): Conditions {
    const options = typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
    const entry = freezeEntry(target, options);
    if (this.entries.some((existing) => sameEntry(existing, entry))) return this;
    return new Conditions({ entries: [...this.entries, entry] });
  }

  withoutCondition(target: NonExhaustionCondition, sourceOrOptions?: string | ConditionEntryOptions): Conditions {
    const options = typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
    const normalized = normalizeNonExhaustion(target);
    const next = this.entries.filter((entry) => !matchesFilter(entry, normalized, options));
    if (next.length === this.entries.length) return this;
    const candidate = new Conditions({ entries: next });
    return candidate.entries.length === this.entries.length &&
      candidate.entries.every((e) => this.entries.some((o) => sameEntry(o, e)))
      ? this
      : candidate;
  }
}

const EMPTY_CONDITIONS = new Conditions();

export function conditions(): Conditions {
  return EMPTY_CONDITIONS;
}
