import type { DamageComponentResult, DamageResult, DamageTag, DamageType } from "../damage/index.js";
import { assertSafeInteger } from "../internal/validation.js";
import {
  ALL_DAMAGE,
  type DamageAdjustmentEntry,
  type DamageDefenseEntry,
  type DamageDefenseOptions,
  type DamageDefenseScope,
  type DamageDefenses,
  type DamageThreshold,
} from "./damage-defenses.js";

export interface DefendedDamageComponent {
  readonly type: DamageType;
  readonly raw: number;
  readonly immune: boolean;
  readonly resisted: boolean;
  readonly vulnerable: boolean;
  readonly final: number;
}

export interface DamageEvaluationOptions {
  readonly multiplier?: number;
  readonly adjustment?: number;
}

interface DamageBucket {
  readonly type: DamageType;
  readonly immune: boolean;
  readonly resisted: boolean;
  readonly vulnerable: boolean;
  readonly adjustmentIndices: readonly number[];
  raw: number;
  adjusted: number;
}

let createDefendedDamage!: (
  input: DamageResult,
  components: readonly DefendedDamageComponent[],
  threshold: DamageThreshold | undefined,
) => DefendedDamage;

export class DefendedDamage {
  readonly input: DamageResult;
  readonly components: readonly DefendedDamageComponent[];
  readonly #threshold: DamageThreshold | undefined;

  private constructor(
    input: DamageResult,
    components: readonly DefendedDamageComponent[],
    threshold: DamageThreshold | undefined,
  ) {
    this.input = input;
    this.components = Object.freeze(components.map((entry) => Object.freeze({ ...entry })));
    this.#threshold = threshold;
    Object.freeze(this);
  }

  static {
    createDefendedDamage = (input, components, threshold) =>
      new DefendedDamage(input, components, threshold);
  }

  get preThresholdTotal(): number {
    let sum = 0;
    for (const component of this.components) {
      sum += component.final;
      assertSafeInteger(sum, "defended damage total");
    }
    return sum;
  }

  get thresholdBlocked(): boolean {
    const pre = this.preThresholdTotal;
    return this.#threshold !== undefined && pre > 0 && pre < this.#threshold.value;
  }

  get total(): number {
    return this.thresholdBlocked ? 0 : this.preThresholdTotal;
  }

  get byType(): ReadonlyMap<DamageType, number> {
    const blocked = this.thresholdBlocked;
    const totals = new Map<DamageType, number>();
    for (const component of this.components) {
      totals.set(component.type, (totals.get(component.type) ?? 0) + (blocked ? 0 : component.final));
    }
    return totals;
  }

  totalOf(type: DamageType): number {
    return this.byType.get(type) ?? 0;
  }
}

function matchesTags(tags: readonly DamageTag[], options: DamageDefenseOptions): boolean {
  if (options.requireTags !== undefined && !options.requireTags.every((t) => tags.includes(t))) return false;
  if (options.excludeTags !== undefined && options.excludeTags.some((t) => tags.includes(t))) return false;
  return true;
}

function matchesScope(scope: DamageDefenseScope, type: DamageType): boolean {
  return scope === ALL_DAMAGE || scope === type;
}

function matchesEntries(entries: readonly DamageDefenseEntry[], component: DamageComponentResult): boolean {
  return entries.some((e) => matchesScope(e.scope, component.type) && matchesTags(component.tags, e));
}

function matchingAdjustmentIndices(adjustments: readonly DamageAdjustmentEntry[], component: DamageComponentResult): number[] {
  const indices: number[] = [];
  for (let i = 0; i < adjustments.length; i += 1) {
    const entry = adjustments[i]!;
    if (entry.scopes.some((s) => matchesScope(s, component.type)) && matchesTags(component.tags, entry)) {
      indices.push(i);
    }
  }
  return indices;
}

function buildBuckets(damage: DamageResult, defenses: DamageDefenses): DamageBucket[] {
  const map = new Map<string, DamageBucket>();
  for (const component of damage.components) {
    const immune = matchesEntries(defenses.immunities, component);
    const resisted = !immune && matchesEntries(defenses.resistances, component);
    const vulnerable = !immune && matchesEntries(defenses.vulnerabilities, component);
    const adjustmentIndices = immune ? [] : matchingAdjustmentIndices(defenses.adjustments, component);
    const key = `${JSON.stringify(component.type)}|${immune ? 1 : 0}|${resisted ? 1 : 0}|${vulnerable ? 1 : 0}|${adjustmentIndices.join(",")}`;
    const existing = map.get(key);
    if (existing !== undefined) {
      const nextRaw = existing.raw + component.roll.total;
      assertSafeInteger(nextRaw, "raw damage");
      existing.raw = nextRaw;
    } else {
      map.set(key, { type: component.type, immune, resisted, vulnerable, adjustmentIndices, raw: component.roll.total, adjusted: 0 });
    }
  }
  return [...map.values()];
}

function applyPoolDelta(buckets: readonly DamageBucket[], delta: number): void {
  if (delta === 0 || buckets.length === 0) return;
  if (delta > 0) {
    const next = buckets[0]!.adjusted + delta;
    assertSafeInteger(next, "adjusted damage");
    buckets[0]!.adjusted = next;
    return;
  }
  let remaining = -delta;
  for (const bucket of buckets) {
    if (remaining === 0) return;
    const deduction = Math.min(Math.max(0, bucket.adjusted), remaining);
    bucket.adjusted -= deduction;
    remaining -= deduction;
  }
  if (remaining > 0) {
    const next = buckets[0]!.adjusted - remaining;
    assertSafeInteger(next, "adjusted damage");
    buckets[0]!.adjusted = next;
  }
}

function applyStage2And3(amount: number, resisted: boolean, vulnerable: boolean): number {
  const afterResistance = resisted ? Math.floor(amount / 2) : amount;
  if (!vulnerable) return afterResistance;
  const doubled = afterResistance * 2;
  assertSafeInteger(doubled, "vulnerable damage");
  return doubled;
}

function validateEvaluationOptions(options?: DamageEvaluationOptions): { multiplier: number; adjustment: number } {
  const multiplier = options?.multiplier ?? 1;
  if (!Number.isFinite(multiplier) || multiplier < 0) {
    throw new RangeError(`multiplier must be a finite number >= 0, received ${multiplier}`);
  }
  const adjustment = options?.adjustment ?? 0;
  assertSafeInteger(adjustment, "adjustment");
  return { multiplier, adjustment };
}

export function evaluateDefenses(
  damage: DamageResult,
  defenses: DamageDefenses,
  options?: DamageEvaluationOptions,
): DefendedDamage {
  const { multiplier, adjustment } = validateEvaluationOptions(options);
  const buckets = buildBuckets(damage, defenses);
  const nonImmune = buckets.filter((b) => !b.immune);
  for (const bucket of buckets) {
    bucket.raw = Math.max(0, bucket.raw);
    if (!bucket.immune) {
      const scaled = Math.floor(bucket.raw * multiplier);
      assertSafeInteger(scaled, "multiplied damage");
      bucket.adjusted = scaled;
    }
  }
  for (let i = 0; i < defenses.adjustments.length; i += 1) {
    applyPoolDelta(nonImmune.filter((b) => b.adjustmentIndices.includes(i)), defenses.adjustments[i]!.value);
  }
  applyPoolDelta(nonImmune, -damage.reductionTotal);
  applyPoolDelta(nonImmune, adjustment);
  const evaluated: DefendedDamageComponent[] = buckets.map((b) => ({
    type: b.type,
    raw: b.raw,
    immune: b.immune,
    resisted: b.resisted,
    vulnerable: b.vulnerable,
    final: b.immune ? 0 : applyStage2And3(Math.max(0, b.adjusted), b.resisted, b.vulnerable),
  }));
  return createDefendedDamage(damage, evaluated, defenses.damageThreshold);
}
