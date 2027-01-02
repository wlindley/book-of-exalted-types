import { resolveTimeSeconds } from "../internal/time-spec.js";
import { assertIntegerInRange, assertNonEmptyString, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { Condition, condition, type NonExhaustionCondition } from "./condition-type.js";
import {
  INDEFINITE_DURATION,
  normalizeDuration,
  type ConditionDuration,
  type ConditionDurationInput,
  type RestType,
  type TimeDurationSpec,
  type TurnPhase,
} from "./duration.js";

export const MAX_EXHAUSTION = 6;

export interface ConditionRemovalFilter {
  readonly source?: string;
  readonly originId?: string;
}

export interface ConditionEntryOptions extends ConditionRemovalFilter {
  readonly duration?: ConditionDurationInput;
}

export interface ConditionEntryInit extends ConditionEntryOptions {
  readonly condition: NonExhaustionCondition;
}

export interface ConditionEntry extends ConditionRemovalFilter {
  readonly condition: NonExhaustionCondition;
  readonly duration: ConditionDuration;
}

export interface ConditionImmunityEntry {
  readonly condition: Condition;
  readonly source?: string;
}

export interface ConditionsInit {
  readonly entries?: readonly ConditionEntryInit[];
  readonly immunities?: readonly ConditionImmunityEntry[];
  readonly exhaustion?: number;
}

export interface ConditionSubject {
  readonly conditions: Conditions;
  readonly id?: string;
}

const EMPTY_ORIGINS: readonly string[] = Object.freeze([]);

const INCAPACITATING: readonly Condition[] = Object.freeze([
  Condition.PARALYZED, Condition.PETRIFIED, Condition.STUNNED, Condition.UNCONSCIOUS,
]);

const SPEED_ZERO_CONDITIONS: readonly Condition[] = Object.freeze([
  Condition.GRAPPLED, Condition.PARALYZED, Condition.PETRIFIED, Condition.RESTRAINED, Condition.UNCONSCIOUS,
]);

export function normalizeNonExhaustion(value: NonExhaustionCondition): NonExhaustionCondition {
  const normalized = condition(value);
  if (normalized === Condition.EXHAUSTION) {
    throw new RangeError("Exhaustion must be tracked via exhaustion levels, not condition entries");
  }
  return normalized;
}

function freezeEntry(target: NonExhaustionCondition, options?: ConditionEntryOptions): ConditionEntry {
  const normalized = normalizeNonExhaustion(target);
  const result: {
    condition: NonExhaustionCondition;
    duration: ConditionDuration;
    source?: string;
    originId?: string;
  } = { condition: normalized, duration: normalizeDuration(options?.duration) };
  if (options?.source !== undefined) result.source = options.source;
  if (options?.originId !== undefined) result.originId = assertNonEmptyString(options.originId, "originId");
  return Object.freeze(result);
}

function freezeImmunity(entry: ConditionImmunityEntry): ConditionImmunityEntry {
  const normalized = condition(entry.condition);
  return Object.freeze(
    entry.source !== undefined ? { condition: normalized, source: entry.source } : { condition: normalized },
  );
}

export function sameEntry(a: ConditionEntry, b: ConditionEntry): boolean {
  return (
    a.condition === b.condition &&
    a.source === b.source &&
    a.originId === b.originId &&
    a.duration.equals(b.duration)
  );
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
  entries: readonly ConditionEntryInit[] | undefined,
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
    result.push(Object.freeze({ condition: Condition.PRONE, duration: INDEFINITE_DURATION }));
  }
  return Object.freeze(result);
}

function matchesFilter(entry: ConditionEntry, target: NonExhaustionCondition, options?: ConditionRemovalFilter): boolean {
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
  readonly exhaustion: number;

  constructor(init: ConditionsInit) {
    const level = init.exhaustion ?? 0;
    assertIntegerInRange(level, 0, MAX_EXHAUSTION, "exhaustion");
    this.immunities = dedupeImmunities(init.immunities);
    this.entries = buildEntries(init.entries, this.immunities);
    this.exhaustion = level + 0;
    Object.freeze(this);
  }

  #with(patch: ConditionsInit): Conditions {
    return new Conditions({
      entries: patch.entries ?? this.entries,
      immunities: patch.immunities ?? this.immunities,
      exhaustion: patch.exhaustion ?? this.exhaustion,
    });
  }

  isImmuneTo(target: Condition): boolean {
    const normalized = condition(target);
    if (hasExplicitImmunity(this.immunities, normalized)) return true;
    return normalized === Condition.POISONED && this.has(Condition.PETRIFIED);
  }

  has(target: Condition): boolean {
    const normalized = condition(target);
    if (this.isImmuneTo(normalized)) return false;
    if (normalized === Condition.EXHAUSTION) return this.exhaustion > 0;
    if (this.entries.some((entry) => entry.condition === normalized)) return true;
    return normalized === Condition.INCAPACITATED && INCAPACITATING.some((cond) => this.has(cond));
  }

  originsOf(target: Condition): readonly string[] {
    const normalized = condition(target);
    if (this.isImmuneTo(normalized) || normalized === Condition.EXHAUSTION) return EMPTY_ORIGINS;
    const seen = new Set<string>();
    for (const entry of this.entries) {
      if (entry.condition === normalized && entry.originId !== undefined) seen.add(entry.originId);
    }
    return seen.size === 0 ? EMPTY_ORIGINS : Object.freeze([...seen]);
  }

  get effectiveConditions(): readonly Condition[] {
    const seen = new Set<Condition>();
    for (const entry of this.entries) {
      if (!this.isImmuneTo(entry.condition)) seen.add(entry.condition);
    }
    if (this.has(Condition.INCAPACITATED)) seen.add(Condition.INCAPACITATED);
    if (this.has(Condition.EXHAUSTION)) seen.add(Condition.EXHAUSTION);
    return Object.freeze([...seen]);
  }

  get exhaustionPenalty(): number {
    return this.has(Condition.EXHAUSTION) ? -2 * this.exhaustion : 0;
  }

  get speedReduction(): number {
    return this.has(Condition.EXHAUSTION) ? 5 * this.exhaustion : 0;
  }

  get isSpeedZero(): boolean {
    return SPEED_ZERO_CONDITIONS.some((cond) => this.has(cond));
  }

  get isDeadFromExhaustion(): boolean {
    return this.has(Condition.EXHAUSTION) && this.exhaustion >= MAX_EXHAUSTION;
  }

  get autoCriticalWithin5Ft(): boolean {
    return this.has(Condition.PARALYZED) || this.has(Condition.UNCONSCIOUS);
  }

  effectiveSpeed(baseSpeed: number): number {
    assertSafeIntegerAtLeast(baseSpeed, 0, "baseSpeed");
    return this.isSpeedZero ? 0 : Math.max(0, baseSpeed - this.speedReduction) + 0;
  }

  withCondition(target: NonExhaustionCondition, sourceOrOptions?: string | ConditionEntryOptions): Conditions {
    const options = typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
    const entry = freezeEntry(target, options);
    if (this.isImmuneTo(entry.condition)) return this;
    if (this.entries.some((existing) => sameEntry(existing, entry))) return this;
    return this.#with({ entries: [...this.entries, entry] });
  }

  withoutCondition(target: NonExhaustionCondition, sourceOrFilter?: string | ConditionRemovalFilter): Conditions {
    const options = typeof sourceOrFilter === "string" ? { source: sourceOrFilter } : sourceOrFilter;
    const filter: ConditionRemovalFilter | undefined =
      options === undefined
        ? undefined
        : {
            ...(options.source !== undefined ? { source: options.source } : {}),
            ...(options.originId !== undefined ? { originId: assertNonEmptyString(options.originId, "originId") } : {}),
          };
    const normalized = normalizeNonExhaustion(target);
    const next = this.entries.filter((entry) => !matchesFilter(entry, normalized, filter));
    if (next.length === this.entries.length) return this;
    const candidate = this.#with({ entries: next });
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
    return next.length === this.immunities.length ? this : this.#with({ immunities: next });
  }

  withoutImmunity(target: Condition | readonly Condition[], source?: string): Conditions {
    const list = toConditionList(target);
    if (list.length === 0) return this;
    const targets = new Set(list.map(condition));
    const next = this.immunities.filter(
      (entry) => !(targets.has(entry.condition) && (source === undefined || entry.source === source)),
    );
    return next.length === this.immunities.length ? this : this.#with({ immunities: next });
  }

  withExhaustion(level: number): Conditions {
    assertIntegerInRange(level, 0, MAX_EXHAUSTION, "exhaustion");
    const normalized = level + 0;
    if (normalized === this.exhaustion) return this;
    if (normalized > this.exhaustion && this.isImmuneTo(Condition.EXHAUSTION)) return this;
    return this.#with({ exhaustion: normalized });
  }

  increaseExhaustionBy(levels: number): Conditions {
    assertSafeIntegerAtLeast(levels, 0, "levels");
    if (levels === 0 || this.isImmuneTo(Condition.EXHAUSTION)) return this;
    const next = Math.min(MAX_EXHAUSTION, this.exhaustion + levels);
    return next === this.exhaustion ? this : this.#with({ exhaustion: next });
  }

  reduceExhaustionBy(levels: number): Conditions {
    assertSafeIntegerAtLeast(levels, 0, "levels");
    if (levels === 0) return this;
    const next = Math.max(0, this.exhaustion - levels);
    return next === this.exhaustion ? this : this.#with({ exhaustion: next });
  }

  #tickEntries(tick: (duration: ConditionDuration) => ConditionDuration | undefined): Conditions {
    let changed = false;
    const next: ConditionEntry[] = [];
    for (const entry of this.entries) {
      const updated = tick(entry.duration);
      if (updated === undefined) {
        changed = true;
      } else if (updated === entry.duration) {
        next.push(entry);
      } else {
        changed = true;
        next.push(freezeEntry(entry.condition, { ...entry, duration: updated }));
      }
    }
    return changed ? this.#with({ entries: next }) : this;
  }

  advanceTime(spec: TimeDurationSpec): Conditions {
    const seconds = resolveTimeSeconds(spec, 0);
    if (seconds === 0) return this;
    return this.#tickEntries((duration) => duration.advanceTime(seconds));
  }

  advanceTurn(actorId: string, phase: TurnPhase): Conditions {
    const trimmed = assertNonEmptyString(actorId, "actorId");
    return this.#tickEntries((duration) => duration.advanceTurn(trimmed, phase));
  }

  finishRest(rest: RestType): Conditions {
    const ticked = this.#tickEntries((duration) => duration.finishRest(rest));
    return rest === "long" ? ticked.reduceExhaustionBy(1) : ticked;
  }

  endConcentration(casterId: string, effectId?: string): Conditions {
    const trimmedCaster = assertNonEmptyString(casterId, "casterId");
    const trimmedEffect = effectId !== undefined ? assertNonEmptyString(effectId, "effectId") : undefined;
    return this.#tickEntries((duration) => duration.endConcentration(trimmedCaster, trimmedEffect));
  }
}

const EMPTY_CONDITIONS = new Conditions({});

export function conditions(): Conditions {
  return EMPTY_CONDITIONS;
}
