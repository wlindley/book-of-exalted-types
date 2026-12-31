import type { AbilityScores } from "../abilities/index.js";
import {
  Weapon,
  calculateArmorClass,
  equipmentProficiencies,
  tool,
  type Armor,
  type ArmorClassBonus,
  type ArmorClassFormula,
  type ArmorClassResult,
  type EquipmentProficiencies,
  type Shield,
  type Tool,
  type WeaponTarget,
} from "../equipment/index.js";
import { normalizeName } from "../internal/normalize.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";

export interface LoadoutInit {
  readonly armor?: Armor;
  readonly shield?: Shield;
  readonly weapons?: readonly Weapon[];
  readonly tools?: readonly Tool[];
  readonly proficiencies?: EquipmentProficiencies;
  readonly armorClassFormulas?: readonly ArmorClassFormula[];
  readonly armorClassBonuses?: readonly ArmorClassBonus[];
}

interface LoadoutPatch {
  readonly armor?: Armor | undefined;
  readonly shield?: Shield | undefined;
  readonly weapons?: readonly Weapon[];
  readonly tools?: readonly Tool[];
  readonly proficiencies?: EquipmentProficiencies;
  readonly armorClassFormulas?: readonly ArmorClassFormula[];
  readonly armorClassBonuses?: readonly ArmorClassBonus[];
}

const EMPTY_WEAPONS: readonly Weapon[] = Object.freeze([]);
const EMPTY_TOOLS: readonly Tool[] = Object.freeze([]);
const EMPTY_FORMULAS: readonly ArmorClassFormula[] = Object.freeze([]);
const EMPTY_BONUSES: readonly ArmorClassBonus[] = Object.freeze([]);

function isReadonlyArray<T>(value: T | readonly T[]): value is readonly T[] {
  return Array.isArray(value);
}

function toArray<T>(value: T | readonly T[]): readonly T[] {
  return isReadonlyArray(value) ? value : [value];
}

function weaponIdOf(target: WeaponTarget): string {
  return target instanceof Weapon ? target.id : normalizeName(target, "Weapon id");
}

function mergeWeapons(existing: readonly Weapon[], incoming: readonly Weapon[]): readonly Weapon[] {
  let next: Weapon[] | undefined;
  for (const weapon of incoming) {
    const list = next ?? existing;
    const index = list.findIndex((item) => item.id === weapon.id);
    if (index === -1) {
      next ??= [...existing];
      next.push(weapon);
    } else if (list[index] !== weapon) {
      next ??= [...existing];
      next[index] = weapon;
    }
  }
  return next !== undefined ? Object.freeze(next) : existing;
}

function mergeTools(existing: readonly Tool[], incoming: readonly Tool[]): readonly Tool[] {
  let next: Tool[] | undefined;
  for (const raw of incoming) {
    const normalized = tool(raw);
    if (!existing.includes(normalized) && (next === undefined || !next.includes(normalized))) {
      next ??= [...existing];
      next.push(normalized);
    }
  }
  return next !== undefined ? Object.freeze(next) : existing;
}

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
  readonly weapons: readonly Weapon[];
  readonly tools: readonly Tool[];
  readonly proficiencies: EquipmentProficiencies;
  readonly armorClassFormulas: readonly ArmorClassFormula[];
  readonly armorClassBonuses: readonly ArmorClassBonus[];

  constructor(init: LoadoutInit = {}) {
    if (init.armor !== undefined) this.armor = init.armor;
    if (init.shield !== undefined) this.shield = init.shield;
    this.weapons = mergeWeapons(EMPTY_WEAPONS, init.weapons ?? EMPTY_WEAPONS);
    this.tools = mergeTools(EMPTY_TOOLS, init.tools ?? EMPTY_TOOLS);
    this.proficiencies = init.proficiencies ?? equipmentProficiencies();
    this.armorClassFormulas = normalizeFormulas(init.armorClassFormulas);
    this.armorClassBonuses = normalizeBonuses(init.armorClassBonuses);
    Object.freeze(this);
  }

  #with(patch: LoadoutPatch): Loadout {
    const armor = "armor" in patch ? patch.armor : this.armor;
    const shield = "shield" in patch ? patch.shield : this.shield;
    return new Loadout({
      ...(armor !== undefined ? { armor } : {}),
      ...(shield !== undefined ? { shield } : {}),
      weapons: patch.weapons ?? this.weapons,
      tools: patch.tools ?? this.tools,
      proficiencies: patch.proficiencies ?? this.proficiencies,
      armorClassFormulas: patch.armorClassFormulas ?? this.armorClassFormulas,
      armorClassBonuses: patch.armorClassBonuses ?? this.armorClassBonuses,
    });
  }

  withArmor(armor: Armor): Loadout {
    return this.armor === armor ? this : this.#with({ armor });
  }

  withoutArmor(): Loadout {
    return this.armor === undefined ? this : this.#with({ armor: undefined });
  }

  withShield(shield: Shield): Loadout {
    return this.shield === shield ? this : this.#with({ shield });
  }

  withoutShield(): Loadout {
    return this.shield === undefined ? this : this.#with({ shield: undefined });
  }

  withWeapon(target: Weapon | readonly Weapon[]): Loadout {
    const next = mergeWeapons(this.weapons, toArray(target));
    return next === this.weapons ? this : this.#with({ weapons: next });
  }

  withoutWeapon(target: WeaponTarget | readonly WeaponTarget[]): Loadout {
    const removals = toArray(target).map(weaponIdOf);
    const next = this.weapons.filter((weapon) => !removals.includes(weapon.id));
    return next.length === this.weapons.length ? this : this.#with({ weapons: next });
  }

  withTool(target: Tool | readonly Tool[]): Loadout {
    const next = mergeTools(this.tools, toArray(target));
    return next === this.tools ? this : this.#with({ tools: next });
  }

  withoutTool(target: Tool | readonly Tool[]): Loadout {
    const removals = toArray(target).map(tool);
    const next = this.tools.filter((entry) => !removals.includes(entry));
    return next.length === this.tools.length ? this : this.#with({ tools: next });
  }

  withProficiencies(proficiencies: EquipmentProficiencies): Loadout {
    return this.proficiencies === proficiencies ? this : this.#with({ proficiencies });
  }

  withArmorClassFormula(formula: ArmorClassFormula): Loadout {
    return this.#with({ armorClassFormulas: [...this.armorClassFormulas, freezeFormula(formula)] });
  }

  plusArmorClass(value: number, source?: string): Loadout {
    assertSafeInteger(value, "armorClassBonus.value");
    if (value === 0) return this;
    const bonus: ArmorClassBonus =
      source !== undefined ? { value: value + 0, source } : { value: value + 0 };
    return this.#with({ armorClassBonuses: [...this.armorClassBonuses, bonus] });
  }

  minusArmorClass(value: number, source?: string): Loadout {
    assertSafeInteger(value, "armorClassBonus.value");
    return this.plusArmorClass(-value, source);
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
