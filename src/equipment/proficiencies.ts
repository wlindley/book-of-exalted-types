import { normalizeName } from "../internal/normalize.js";
import type { AbilityCheck } from "../skills/index.js";
import { Armor, type ArmorCategory } from "./armor.js";
import { tool, type Tool } from "./tool.js";
import { Weapon, type WeaponCategory } from "./weapon.js";

export type WeaponTarget = Weapon | string;

export interface EquipmentProficienciesInit {
  readonly armorCategories?: readonly ArmorCategory[];
  readonly shields?: boolean;
  readonly weaponCategories?: readonly WeaponCategory[];
  readonly weapons?: readonly WeaponTarget[];
  readonly weaponMasteries?: readonly WeaponTarget[];
  readonly tools?: readonly Tool[];
}

function toArray<T>(value: T | readonly T[]): readonly T[] {
  return Array.isArray(value) ? value : [value as T];
}

function normalizeWeaponId(target: WeaponTarget): string {
  return target instanceof Weapon ? target.baseId : normalizeName(target, "Weapon id");
}

function mergeUnique<T>(existing: readonly T[], incoming: readonly T[]): readonly T[] {
  let next: T[] | undefined;
  for (const item of incoming) {
    if (!existing.includes(item) && (next === undefined || !next.includes(item))) {
      next ??= [...existing];
      next.push(item);
    }
  }
  return next !== undefined ? Object.freeze(next) : existing;
}

const EMPTY_ARRAY: readonly never[] = Object.freeze([]);

export class EquipmentProficiencies {
  readonly armorCategories: readonly ArmorCategory[];
  readonly shields: boolean;
  readonly weaponCategories: readonly WeaponCategory[];
  readonly weapons: readonly string[];
  readonly weaponMasteries: readonly string[];
  readonly tools: readonly Tool[];

  constructor(init: EquipmentProficienciesInit = {}) {
    this.armorCategories = mergeUnique(EMPTY_ARRAY, init.armorCategories ?? EMPTY_ARRAY);
    this.shields = init.shields ?? false;
    this.weaponCategories = mergeUnique(EMPTY_ARRAY, init.weaponCategories ?? EMPTY_ARRAY);
    this.weapons = mergeUnique(EMPTY_ARRAY, (init.weapons ?? EMPTY_ARRAY).map(normalizeWeaponId));
    this.weaponMasteries = mergeUnique(
      EMPTY_ARRAY,
      (init.weaponMasteries ?? EMPTY_ARRAY).map(normalizeWeaponId),
    );
    this.tools = mergeUnique(EMPTY_ARRAY, (init.tools ?? EMPTY_ARRAY).map(tool));
    Object.freeze(this);
  }

  #with(patch: Partial<EquipmentProficienciesInit>): EquipmentProficiencies {
    return new EquipmentProficiencies({
      armorCategories: patch.armorCategories ?? this.armorCategories,
      shields: patch.shields ?? this.shields,
      weaponCategories: patch.weaponCategories ?? this.weaponCategories,
      weapons: patch.weapons ?? this.weapons,
      weaponMasteries: patch.weaponMasteries ?? this.weaponMasteries,
      tools: patch.tools ?? this.tools,
    });
  }

  withArmorTraining(category: ArmorCategory | readonly ArmorCategory[]): EquipmentProficiencies {
    const next = mergeUnique(this.armorCategories, toArray(category));
    return next === this.armorCategories ? this : this.#with({ armorCategories: next });
  }

  withShieldTraining(): EquipmentProficiencies {
    return this.shields ? this : this.#with({ shields: true });
  }

  withoutShieldTraining(): EquipmentProficiencies {
    return !this.shields ? this : this.#with({ shields: false });
  }

  withWeaponCategory(category: WeaponCategory | readonly WeaponCategory[]): EquipmentProficiencies {
    const next = mergeUnique(this.weaponCategories, toArray(category));
    return next === this.weaponCategories ? this : this.#with({ weaponCategories: next });
  }

  withWeapon(target: WeaponTarget | readonly WeaponTarget[]): EquipmentProficiencies {
    const next = mergeUnique(this.weapons, toArray(target).map(normalizeWeaponId));
    return next === this.weapons ? this : this.#with({ weapons: next });
  }

  withWeaponMastery(target: WeaponTarget | readonly WeaponTarget[]): EquipmentProficiencies {
    const next = mergeUnique(this.weaponMasteries, toArray(target).map(normalizeWeaponId));
    return next === this.weaponMasteries ? this : this.#with({ weaponMasteries: next });
  }

  withTool(target: Tool | readonly Tool[]): EquipmentProficiencies {
    const next = mergeUnique(this.tools, toArray(target).map(tool));
    return next === this.tools ? this : this.#with({ tools: next });
  }

  hasArmorTraining(target: Armor | ArmorCategory): boolean {
    const category = target instanceof Armor ? target.category : target;
    return this.armorCategories.includes(category);
  }

  isProficientWithWeapon(target: WeaponTarget): boolean {
    if (target instanceof Weapon) {
      return this.weaponCategories.includes(target.category) || this.weapons.includes(target.baseId);
    }
    return this.weapons.includes(normalizeName(target, "Weapon id"));
  }

  hasWeaponMastery(target: WeaponTarget): boolean {
    return this.weaponMasteries.includes(normalizeWeaponId(target));
  }

  hasToolProficiency(target: Tool): boolean {
    return this.tools.includes(tool(target));
  }
}

const EMPTY_PROFICIENCIES = new EquipmentProficiencies();

export function equipmentProficiencies(
  init?: EquipmentProficienciesInit,
): EquipmentProficiencies {
  return init === undefined ? EMPTY_PROFICIENCIES : new EquipmentProficiencies(init);
}

export function applyToolProficiency<TCheck extends AbilityCheck>(
  check: TCheck,
  targetTool: Tool,
  proficiencies: EquipmentProficiencies,
): TCheck {
  if (!proficiencies.hasToolProficiency(targetTool)) return check;
  return check.withToolProficiency(tool(targetTool)) as TCheck;
}
