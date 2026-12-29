import type { DamageResult, DamageType } from "../damage/index.js";
import { assertSafeInteger } from "../internal/validation.js";
import { ALL_DAMAGE, type DamageDefenseEntry, type DamageDefenses } from "./damage-defenses.js";

export interface DefendedDamageComponent {
  readonly type: DamageType;
  readonly raw: number;
  readonly immune: boolean;
  readonly resisted: boolean;
  readonly vulnerable: boolean;
  readonly final: number;
}

let createDefendedDamage!: (input: DamageResult, components: readonly DefendedDamageComponent[]) => DefendedDamage;

export class DefendedDamage {
  readonly input: DamageResult;
  readonly components: readonly DefendedDamageComponent[];

  private constructor(input: DamageResult, components: readonly DefendedDamageComponent[]) {
    this.input = input;
    this.components = Object.freeze(components.map((entry) => Object.freeze({ ...entry })));
    Object.freeze(this);
  }

  static {
    createDefendedDamage = (input, components) => new DefendedDamage(input, components);
  }

  get byType(): ReadonlyMap<DamageType, number> {
    const totals = new Map<DamageType, number>();
    for (const component of this.components) {
      totals.set(component.type, (totals.get(component.type) ?? 0) + component.final);
    }
    return totals;
  }

  totalOf(type: DamageType): number {
    return this.byType.get(type) ?? 0;
  }

  get total(): number {
    let sum = 0;
    for (const component of this.components) {
      sum += component.final;
      assertSafeInteger(sum, "defended damage total");
    }
    return sum;
  }
}

function hasMatchingEntry(entries: readonly DamageDefenseEntry[], type: DamageType): boolean {
  return entries.some((entry) => entry.scope === ALL_DAMAGE || entry.scope === type);
}

function applyResistanceAndVulnerability(amount: number, resisted: boolean, vulnerable: boolean): number {
  const afterResistance = resisted ? Math.floor(amount / 2) : amount;
  if (!vulnerable) return afterResistance;
  const doubled = afterResistance * 2;
  assertSafeInteger(doubled, "vulnerable damage");
  return doubled;
}

export function evaluateDefenses(damage: DamageResult, defenses: DamageDefenses): DefendedDamage {
  let remainingReduction = damage.reductionTotal;
  const evaluated: DefendedDamageComponent[] = [];
  for (const [type, raw] of damage.byType) {
    if (hasMatchingEntry(defenses.immunities, type)) {
      evaluated.push({ type, raw, immune: true, resisted: false, vulnerable: false, final: 0 });
      continue;
    }
    const deduction = Math.min(raw, remainingReduction);
    remainingReduction -= deduction;
    const resisted = hasMatchingEntry(defenses.resistances, type);
    const vulnerable = hasMatchingEntry(defenses.vulnerabilities, type);
    const final = applyResistanceAndVulnerability(raw - deduction, resisted, vulnerable);
    evaluated.push({ type, raw, immune: false, resisted, vulnerable, final });
  }
  return createDefendedDamage(damage, evaluated);
}
