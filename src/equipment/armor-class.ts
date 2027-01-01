import { Ability, type AbilityScores } from "../abilities/index.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { Armor, ArmorCategory } from "./armor.js";
import type { EquipmentProficiencies } from "./proficiencies.js";
import type { Shield } from "./shield.js";

export interface ArmorClassFormula {
  readonly label?: string;
  readonly base: number;
  readonly abilities: readonly Ability[];
  readonly maxDexBonus?: number;
  readonly requiresUnarmored?: boolean;
  readonly allowsShield?: boolean;
}

export interface ArmorClassBonus {
  readonly value: number;
  readonly source?: string;
}

export interface ArmorClassOptions {
  readonly abilities: AbilityScores;
  readonly armor?: Armor;
  readonly shield?: Shield;
  readonly proficiencies?: EquipmentProficiencies;
  readonly hasShieldTraining?: boolean;
  readonly formulas?: readonly ArmorClassFormula[];
  readonly bonuses?: readonly ArmorClassBonus[];
}

let createArmorClassResult!: (
  base: number,
  shieldBonus: number,
  flatBonus: number,
  source: string,
) => ArmorClassResult;

export class ArmorClassResult {
  private constructor(
    readonly base: number,
    readonly shieldBonus: number,
    readonly flatBonus: number,
    readonly source: string,
  ) {
    Object.freeze(this);
  }

  static {
    createArmorClassResult = (base, shieldBonus, flatBonus, source) =>
      new ArmorClassResult(base, shieldBonus, flatBonus, source);
  }

  get total(): number {
    return this.base + this.shieldBonus + this.flatBonus + 0;
  }
}

interface AcCandidate {
  readonly base: bigint;
  readonly shieldBonus: bigint;
  readonly source: string;
}

const UNARMORED_BASE_AC = 10n;
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function toSafeInteger(value: bigint, name: string): number {
  if (value < MIN_SAFE_BIGINT || value > MAX_SAFE_BIGINT) {
    throw new RangeError(`${name} exceeds safe integer range`);
  }
  return Number(value);
}

function armorBaseAc(armor: Armor, dexModifier: number): bigint {
  if (armor.category === ArmorCategory.HEAVY) {
    return BigInt(armor.baseAc);
  }
  const dexContribution =
    armor.maxDexBonus !== undefined ? Math.min(dexModifier, armor.maxDexBonus) : dexModifier;
  return BigInt(armor.baseAc) + BigInt(dexContribution);
}

function validateFormula(formula: ArmorClassFormula): void {
  assertSafeIntegerAtLeast(formula.base, 0, "formula.base");
  if (formula.maxDexBonus !== undefined) {
    assertSafeIntegerAtLeast(formula.maxDexBonus, 0, "formula.maxDexBonus");
  }
}

function evaluateFormula(
  formula: ArmorClassFormula,
  abilities: AbilityScores,
  trainedShieldBonus: bigint,
): AcCandidate {
  let base = BigInt(formula.base);
  for (const ability of new Set(formula.abilities)) {
    const mod = abilities.modifier(ability);
    const contribution =
      ability === Ability.DEX && formula.maxDexBonus !== undefined
        ? Math.min(mod, formula.maxDexBonus)
        : mod;
    base += BigInt(contribution);
  }
  const shieldBonus = formula.allowsShield === false ? 0n : trainedShieldBonus;
  return { base, shieldBonus, source: formula.label ?? "Custom Formula" };
}

function sumBonuses(bonuses: readonly ArmorClassBonus[] | undefined): bigint {
  if (bonuses === undefined) return 0n;
  let total = 0n;
  for (const bonus of bonuses) {
    assertSafeInteger(bonus.value, "bonus.value");
    total += BigInt(bonus.value);
  }
  return total;
}

export function calculateArmorClass(options: ArmorClassOptions): ArmorClassResult {
  const dexMod = options.abilities.modifier(Ability.DEX);
  const shieldTrained = options.hasShieldTraining ?? options.proficiencies?.shields ?? true;
  const trainedShieldBonus = BigInt(options.shield !== undefined && shieldTrained ? options.shield.acBonus : 0);
  let best: AcCandidate = {
    base: options.armor !== undefined ? armorBaseAc(options.armor, dexMod) : UNARMORED_BASE_AC + BigInt(dexMod),
    shieldBonus: trainedShieldBonus,
    source: options.armor !== undefined ? options.armor.name : "Unarmored",
  };
  for (const formula of options.formulas ?? []) {
    validateFormula(formula);
    if (formula.requiresUnarmored === true && options.armor !== undefined) continue;
    const candidate = evaluateFormula(formula, options.abilities, trainedShieldBonus);
    if (candidate.base + candidate.shieldBonus > best.base + best.shieldBonus) {
      best = candidate;
    }
  }
  const flatBonus = sumBonuses(options.bonuses);
  const base = toSafeInteger(best.base, "Armor Class base");
  const shieldBonus = toSafeInteger(best.shieldBonus, "Armor Class shield bonus");
  const flat = toSafeInteger(flatBonus, "Armor Class flat bonus");
  toSafeInteger(best.base + best.shieldBonus + flatBonus, "Armor Class total");
  return createArmorClassResult(base, shieldBonus, flat, best.source);
}
