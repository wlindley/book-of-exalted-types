import { Ability, type AbilityScores } from "../abilities/index.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { Armor, ArmorCategory } from "./armor.js";
import type { EquipmentProficiencies } from "./proficiencies.js";
import type { Shield } from "./shield.js";

export interface ArmorClassFormula {
  readonly label?: string;
  readonly base: number;
  readonly abilities: readonly Ability[];
  readonly maxDex?: number;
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

export interface ArmorClassResult {
  readonly base: number;
  readonly shieldBonus: number;
  readonly flatBonus: number;
  readonly total: number;
  readonly source: string;
}

interface AcCandidate {
  readonly base: number;
  readonly shieldBonus: number;
  readonly source: string;
}

const UNARMORED_BASE_AC = 10;

function armorBaseAc(armor: Armor, dexModifier: number): number {
  switch (armor.category) {
    case ArmorCategory.LIGHT:
      return armor.baseAc + dexModifier;
    case ArmorCategory.MEDIUM:
      return armor.baseAc + Math.min(dexModifier, armor.maxDexBonus as number);
    case ArmorCategory.HEAVY:
      return armor.baseAc;
  }
}

function validateFormula(formula: ArmorClassFormula): void {
  assertSafeIntegerAtLeast(formula.base, 0, "formula.base");
  if (formula.maxDex !== undefined) {
    assertSafeIntegerAtLeast(formula.maxDex, 0, "formula.maxDex");
  }
}

function evaluateFormula(
  formula: ArmorClassFormula,
  abilities: AbilityScores,
  trainedShieldBonus: number,
): AcCandidate {
  let base = formula.base;
  for (const ability of formula.abilities) {
    const mod = abilities.modifier(ability);
    base +=
      ability === Ability.DEX && formula.maxDex !== undefined
        ? Math.min(mod, formula.maxDex)
        : mod;
  }
  const shieldBonus = formula.allowsShield === false ? 0 : trainedShieldBonus;
  return { base, shieldBonus, source: formula.label ?? "Custom Formula" };
}

function sumBonuses(bonuses: readonly ArmorClassBonus[] | undefined): number {
  if (bonuses === undefined) return 0;
  let total = 0;
  for (const bonus of bonuses) {
    assertSafeInteger(bonus.value, "bonus.value");
    total += bonus.value;
  }
  return total;
}

export function calculateArmorClass(options: ArmorClassOptions): ArmorClassResult {
  const dexMod = options.abilities.modifier(Ability.DEX);
  const shieldTrained = options.hasShieldTraining ?? options.proficiencies?.shields ?? true;
  const trainedShieldBonus = options.shield !== undefined && shieldTrained ? options.shield.acBonus : 0;
  let best: AcCandidate = {
    base: options.armor !== undefined ? armorBaseAc(options.armor, dexMod) : UNARMORED_BASE_AC + dexMod,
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
  return Object.freeze({
    base: best.base + 0,
    shieldBonus: best.shieldBonus + 0,
    flatBonus: flatBonus + 0,
    total: best.base + best.shieldBonus + flatBonus + 0,
    source: best.source,
  });
}
