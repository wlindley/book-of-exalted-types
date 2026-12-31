import type { AbilityScores } from "../abilities/index.js";
import {
  calculateArmorClass,
  equipmentProficiencies,
  type Armor,
  type ArmorClassBonus,
  type ArmorClassFormula,
  type ArmorClassResult,
  type EquipmentProficiencies,
  type Shield,
} from "../equipment/index.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";

export interface LoadoutInit {
  readonly armor?: Armor;
  readonly shield?: Shield;
  readonly proficiencies?: EquipmentProficiencies;
  readonly armorClassFormulas?: readonly ArmorClassFormula[];
  readonly armorClassBonuses?: readonly ArmorClassBonus[];
}

const EMPTY_FORMULAS: readonly ArmorClassFormula[] = Object.freeze([]);
const EMPTY_BONUSES: readonly ArmorClassBonus[] = Object.freeze([]);

function freezeFormula(formula: ArmorClassFormula): ArmorClassFormula {
  assertSafeIntegerAtLeast(formula.base, 0, "formula.base");
  if (formula.maxDex !== undefined) {
    assertSafeIntegerAtLeast(formula.maxDex, 0, "formula.maxDex");
  }
  return Object.freeze({
    base: formula.base + 0,
    abilities: Object.freeze([...formula.abilities]),
    ...(formula.label !== undefined ? { label: formula.label } : {}),
    ...(formula.maxDex !== undefined ? { maxDex: formula.maxDex + 0 } : {}),
    ...(formula.requiresUnarmored !== undefined
      ? { requiresUnarmored: formula.requiresUnarmored }
      : {}),
    ...(formula.allowsShield !== undefined ? { allowsShield: formula.allowsShield } : {}),
  });
}

function normalizeFormulas(
  formulas: readonly ArmorClassFormula[] | undefined,
): readonly ArmorClassFormula[] {
  if (formulas === undefined || formulas.length === 0) return EMPTY_FORMULAS;
  return Object.freeze(formulas.map(freezeFormula));
}

function normalizeBonuses(
  bonuses: readonly ArmorClassBonus[] | undefined,
): readonly ArmorClassBonus[] {
  if (bonuses === undefined || bonuses.length === 0) return EMPTY_BONUSES;
  const result: ArmorClassBonus[] = [];
  for (const bonus of bonuses) {
    assertSafeInteger(bonus.value, "armorClassBonus.value");
    if (bonus.value === 0) continue;
    result.push(
      Object.freeze({
        value: bonus.value + 0,
        ...(bonus.source !== undefined ? { source: bonus.source } : {}),
      }),
    );
  }
  return result.length === 0 ? EMPTY_BONUSES : Object.freeze(result);
}

export class Loadout {
  readonly armor?: Armor;
  readonly shield?: Shield;
  readonly proficiencies: EquipmentProficiencies;
  readonly armorClassFormulas: readonly ArmorClassFormula[];
  readonly armorClassBonuses: readonly ArmorClassBonus[];

  constructor(init: LoadoutInit = {}) {
    if (init.armor !== undefined) this.armor = init.armor;
    if (init.shield !== undefined) this.shield = init.shield;
    this.proficiencies = init.proficiencies ?? equipmentProficiencies();
    this.armorClassFormulas = normalizeFormulas(init.armorClassFormulas);
    this.armorClassBonuses = normalizeBonuses(init.armorClassBonuses);
    Object.freeze(this);
  }

  armorClassBreakdown(abilities: AbilityScores): ArmorClassResult {
    return calculateArmorClass({
      abilities,
      ...(this.armor !== undefined ? { armor: this.armor } : {}),
      ...(this.shield !== undefined ? { shield: this.shield } : {}),
      proficiencies: this.proficiencies,
      formulas: this.armorClassFormulas,
      bonuses: this.armorClassBonuses,
    });
  }

  speedPenaltyFor(abilities: AbilityScores): number {
    return this.armor !== undefined ? this.armor.speedPenaltyFor(abilities) : 0;
  }
}

const EMPTY_LOADOUT = new Loadout();

export function loadout(init?: LoadoutInit): Loadout {
  return init === undefined ? EMPTY_LOADOUT : new Loadout(init);
}
