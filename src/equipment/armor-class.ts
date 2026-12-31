import { Ability, type AbilityScores } from "../abilities/index.js";
import { Armor, ArmorCategory } from "./armor.js";
import type { Shield } from "./shield.js";

export interface ArmorClassOptions {
  readonly abilities: AbilityScores;
  readonly armor?: Armor;
  readonly shield?: Shield;
  readonly hasShieldTraining?: boolean;
}

export interface ArmorClassResult {
  readonly base: number;
  readonly shieldBonus: number;
  readonly total: number;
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

export function calculateArmorClass(options: ArmorClassOptions): ArmorClassResult {
  const dexMod = options.abilities.modifier(Ability.DEX);
  const base =
    options.armor !== undefined ? armorBaseAc(options.armor, dexMod) : UNARMORED_BASE_AC + dexMod;
  const source = options.armor !== undefined ? options.armor.name : "Unarmored";
  const shieldBonus =
    options.shield !== undefined && options.hasShieldTraining !== false ? options.shield.acBonus : 0;
  return Object.freeze({
    base: base + 0,
    shieldBonus: shieldBonus + 0,
    total: base + shieldBonus + 0,
    source,
  });
}
