import { Ability, type AbilityScores } from "../abilities/index.js";
import type { DamagePool } from "../damage/index.js";
import { normalizeName } from "../internal/normalize.js";
import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import {
  assertNonEmptyString,
  assertNonNegativeFinite,
  validateOptionalCostCp,
} from "./validation.js";
import { weaponMastery, type WeaponMastery } from "./weapon-mastery.js";

export enum WeaponCategory {
  SIMPLE = "simple",
  MARTIAL = "martial",
}

export const ALL_WEAPON_CATEGORIES = Object.freeze([
  WeaponCategory.SIMPLE,
  WeaponCategory.MARTIAL,
] as const);

export enum WeaponRangeKind {
  MELEE = "melee",
  RANGED = "ranged",
}

export const ALL_WEAPON_RANGE_KINDS = Object.freeze([
  WeaponRangeKind.MELEE,
  WeaponRangeKind.RANGED,
] as const);

export const WeaponProperty = Object.freeze({
  AMMUNITION: "ammunition",
  FINESSE: "finesse",
  HEAVY: "heavy",
  LIGHT: "light",
  LOADING: "loading",
  RANGE: "range",
  REACH: "reach",
  THROWN: "thrown",
  TWO_HANDED: "two-handed",
  VERSATILE: "versatile",
} as const);

export const STANDARD_WEAPON_PROPERTIES = Object.freeze([
  WeaponProperty.AMMUNITION,
  WeaponProperty.FINESSE,
  WeaponProperty.HEAVY,
  WeaponProperty.LIGHT,
  WeaponProperty.LOADING,
  WeaponProperty.RANGE,
  WeaponProperty.REACH,
  WeaponProperty.THROWN,
  WeaponProperty.TWO_HANDED,
  WeaponProperty.VERSATILE,
] as const);

export type StandardWeaponProperty = (typeof STANDARD_WEAPON_PROPERTIES)[number];

declare const weaponPropertyBrand: unique symbol;

export type CustomWeaponProperty = string & {
  readonly [weaponPropertyBrand]: "WeaponProperty";
};

export type WeaponProperty = StandardWeaponProperty | CustomWeaponProperty;

const STANDARD_WEAPON_PROPERTY_SET: ReadonlySet<string> = new Set(STANDARD_WEAPON_PROPERTIES);

export function weaponProperty(name: string): WeaponProperty {
  return normalizeName(name, "Weapon property") as WeaponProperty;
}

export function isStandardWeaponProperty(
  value: WeaponProperty,
): value is StandardWeaponProperty {
  return STANDARD_WEAPON_PROPERTY_SET.has(value);
}

export interface WeaponRange {
  readonly normal: number;
  readonly long: number;
}

export type TwoHandedMode = "always" | "unmounted";

export interface WeaponInit {
  readonly id: string;
  readonly baseId?: string;
  readonly name: string;
  readonly category: WeaponCategory;
  readonly rangeKind: WeaponRangeKind;
  readonly damage: DamagePool;
  readonly versatileDamage?: DamagePool;
  readonly properties?: readonly WeaponProperty[];
  readonly range?: WeaponRange;
  readonly ammunitionType?: string;
  readonly twoHanded?: TwoHandedMode;
  readonly mastery?: WeaponMastery;
  readonly weightLb: number;
  readonly costCp?: number;
}

const HEAVY_ABILITY_THRESHOLD = 13;

function freezeProperties(properties: readonly WeaponProperty[] | undefined): readonly WeaponProperty[] {
  if (properties === undefined || properties.length === 0) return Object.freeze([]);
  return Object.freeze([...new Set(properties.map(weaponProperty))]);
}

function freezeRange(range: WeaponRange): WeaponRange {
  assertSafeIntegerAtLeast(range.normal, 1, "range.normal");
  assertSafeIntegerAtLeast(range.long, range.normal, "range.long");
  return Object.freeze({ normal: range.normal, long: range.long });
}

export class Weapon {
  readonly id: string;
  readonly baseId: string;
  readonly name: string;
  readonly category: WeaponCategory;
  readonly rangeKind: WeaponRangeKind;
  readonly damage: DamagePool;
  readonly versatileDamage?: DamagePool;
  readonly properties: readonly WeaponProperty[];
  readonly range?: WeaponRange;
  readonly ammunitionType?: string;
  readonly twoHanded?: TwoHandedMode;
  readonly mastery?: WeaponMastery;
  readonly weightLb: number;
  readonly costCp?: number;

  constructor(init: WeaponInit) {
    this.id = normalizeName(init.id, "Weapon id");
    this.baseId = init.baseId !== undefined ? normalizeName(init.baseId, "Weapon baseId") : this.id;
    this.name = assertNonEmptyString(init.name, "Weapon name");
    this.category = init.category;
    this.rangeKind = init.rangeKind;
    this.damage = init.damage;
    if (init.versatileDamage !== undefined) this.versatileDamage = init.versatileDamage;
    this.properties = freezeProperties(init.properties);
    if (init.range !== undefined) this.range = freezeRange(init.range);
    if (init.ammunitionType !== undefined) {
      this.ammunitionType = assertNonEmptyString(init.ammunitionType, "ammunitionType");
    }
    if (init.twoHanded !== undefined && !this.properties.includes(WeaponProperty.TWO_HANDED)) {
      throw new RangeError("twoHanded requires WeaponProperty.TWO_HANDED");
    }
    const twoHanded = init.twoHanded ?? (this.properties.includes(WeaponProperty.TWO_HANDED) ? "always" : undefined);
    if (twoHanded !== undefined) this.twoHanded = twoHanded;
    if (init.mastery !== undefined) this.mastery = weaponMastery(init.mastery);
    this.weightLb = assertNonNegativeFinite(init.weightLb, "weightLb");
    const cost = validateOptionalCostCp(init.costCp);
    if (cost !== undefined) this.costCp = cost;
    Object.freeze(this);
  }

  hasProperty(property: WeaponProperty): boolean {
    return this.properties.includes(weaponProperty(property));
  }

  hasHeavyDisadvantageFor(abilities: AbilityScores): boolean {
    if (!this.hasProperty(WeaponProperty.HEAVY)) return false;
    const ability = this.rangeKind === WeaponRangeKind.MELEE ? Ability.STR : Ability.DEX;
    return abilities.value(ability) < HEAVY_ABILITY_THRESHOLD;
  }
}
