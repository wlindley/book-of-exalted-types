import { Ability, type AbilityScores } from "../abilities/index.js";
import { DamageType, damage, type DamagePool } from "../damage/index.js";
import { D4, D6, D8, D10, D12, dice } from "../dice/index.js";
import { normalizeName } from "../internal/normalize.js";
import { assertNonEmptyString, assertNonNegativeFinite, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { validateOptionalCostCp } from "./validation.js";
import { WeaponMastery, weaponMastery } from "./weapon-mastery.js";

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

  withId(id: string): Weapon {
    const normalized = normalizeName(id, "Weapon id");
    if (normalized === this.id) return this;
    return new Weapon({
      id: normalized,
      baseId: this.baseId,
      name: this.name,
      category: this.category,
      rangeKind: this.rangeKind,
      damage: this.damage,
      ...(this.versatileDamage !== undefined ? { versatileDamage: this.versatileDamage } : {}),
      properties: this.properties,
      ...(this.range !== undefined ? { range: this.range } : {}),
      ...(this.ammunitionType !== undefined ? { ammunitionType: this.ammunitionType } : {}),
      ...(this.twoHanded !== undefined ? { twoHanded: this.twoHanded } : {}),
      ...(this.mastery !== undefined ? { mastery: this.mastery } : {}),
      weightLb: this.weightLb,
      ...(this.costCp !== undefined ? { costCp: this.costCp } : {}),
    });
  }

  static readonly CLUB = new Weapon({
    id: "club",
    name: "Club",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D4), DamageType.BLUDGEONING),
    properties: [WeaponProperty.LIGHT],
    mastery: WeaponMastery.SLOW,
    weightLb: 2,
    costCp: 10,
  });

  static readonly DAGGER = new Weapon({
    id: "dagger",
    name: "Dagger",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D4), DamageType.PIERCING),
    properties: [WeaponProperty.FINESSE, WeaponProperty.LIGHT, WeaponProperty.THROWN, WeaponProperty.RANGE],
    range: { normal: 20, long: 60 },
    mastery: WeaponMastery.NICK,
    weightLb: 1,
    costCp: 200,
  });

  static readonly GREATCLUB = new Weapon({
    id: "greatclub",
    name: "Greatclub",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.BLUDGEONING),
    properties: [WeaponProperty.TWO_HANDED],
    mastery: WeaponMastery.PUSH,
    weightLb: 10,
    costCp: 20,
  });

  static readonly HANDAXE = new Weapon({
    id: "handaxe",
    name: "Handaxe",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D6), DamageType.SLASHING),
    properties: [WeaponProperty.LIGHT, WeaponProperty.THROWN, WeaponProperty.RANGE],
    range: { normal: 20, long: 60 },
    mastery: WeaponMastery.VEX,
    weightLb: 2,
    costCp: 500,
  });

  static readonly JAVELIN = new Weapon({
    id: "javelin",
    name: "Javelin",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D6), DamageType.PIERCING),
    properties: [WeaponProperty.THROWN, WeaponProperty.RANGE],
    range: { normal: 30, long: 120 },
    mastery: WeaponMastery.SLOW,
    weightLb: 2,
    costCp: 50,
  });

  static readonly LIGHT_HAMMER = new Weapon({
    id: "light-hammer",
    name: "Light Hammer",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D4), DamageType.BLUDGEONING),
    properties: [WeaponProperty.LIGHT, WeaponProperty.THROWN, WeaponProperty.RANGE],
    range: { normal: 20, long: 60 },
    mastery: WeaponMastery.NICK,
    weightLb: 2,
    costCp: 200,
  });

  static readonly MACE = new Weapon({
    id: "mace",
    name: "Mace",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D6), DamageType.BLUDGEONING),
    mastery: WeaponMastery.SAP,
    weightLb: 4,
    costCp: 500,
  });

  static readonly QUARTERSTAFF = new Weapon({
    id: "quarterstaff",
    name: "Quarterstaff",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D6), DamageType.BLUDGEONING),
    versatileDamage: damage(dice(1, D8), DamageType.BLUDGEONING),
    properties: [WeaponProperty.VERSATILE],
    mastery: WeaponMastery.TOPPLE,
    weightLb: 4,
    costCp: 20,
  });

  static readonly SICKLE = new Weapon({
    id: "sickle",
    name: "Sickle",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D4), DamageType.SLASHING),
    properties: [WeaponProperty.LIGHT],
    mastery: WeaponMastery.NICK,
    weightLb: 2,
    costCp: 100,
  });

  static readonly SPEAR = new Weapon({
    id: "spear",
    name: "Spear",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D6), DamageType.PIERCING),
    versatileDamage: damage(dice(1, D8), DamageType.PIERCING),
    properties: [WeaponProperty.THROWN, WeaponProperty.RANGE, WeaponProperty.VERSATILE],
    range: { normal: 20, long: 60 },
    mastery: WeaponMastery.SAP,
    weightLb: 3,
    costCp: 100,
  });

  static readonly DART = new Weapon({
    id: "dart",
    name: "Dart",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D4), DamageType.PIERCING),
    properties: [WeaponProperty.FINESSE, WeaponProperty.THROWN, WeaponProperty.RANGE],
    range: { normal: 20, long: 60 },
    mastery: WeaponMastery.VEX,
    weightLb: 0.25,
    costCp: 5,
  });

  static readonly LIGHT_CROSSBOW = new Weapon({
    id: "light-crossbow",
    name: "Light Crossbow",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D8), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.LOADING, WeaponProperty.TWO_HANDED],
    range: { normal: 80, long: 320 },
    ammunitionType: "Bolt",
    mastery: WeaponMastery.SLOW,
    weightLb: 5,
    costCp: 2500,
  });

  static readonly SHORTBOW = new Weapon({
    id: "shortbow",
    name: "Shortbow",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D6), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.TWO_HANDED],
    range: { normal: 80, long: 320 },
    ammunitionType: "Arrow",
    mastery: WeaponMastery.VEX,
    weightLb: 2,
    costCp: 2500,
  });

  static readonly SLING = new Weapon({
    id: "sling",
    name: "Sling",
    category: WeaponCategory.SIMPLE,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D4), DamageType.BLUDGEONING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE],
    range: { normal: 30, long: 120 },
    ammunitionType: "Bullet",
    mastery: WeaponMastery.SLOW,
    weightLb: 0,
    costCp: 10,
  });

  static readonly BATTLEAXE = new Weapon({
    id: "battleaxe",
    name: "Battleaxe",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.SLASHING),
    versatileDamage: damage(dice(1, D10), DamageType.SLASHING),
    properties: [WeaponProperty.VERSATILE],
    mastery: WeaponMastery.TOPPLE,
    weightLb: 4,
    costCp: 1000,
  });

  static readonly FLAIL = new Weapon({
    id: "flail",
    name: "Flail",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.BLUDGEONING),
    mastery: WeaponMastery.SAP,
    weightLb: 2,
    costCp: 1000,
  });

  static readonly GLAIVE = new Weapon({
    id: "glaive",
    name: "Glaive",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D10), DamageType.SLASHING),
    properties: [WeaponProperty.HEAVY, WeaponProperty.REACH, WeaponProperty.TWO_HANDED],
    mastery: WeaponMastery.GRAZE,
    weightLb: 6,
    costCp: 2000,
  });

  static readonly GREATAXE = new Weapon({
    id: "greataxe",
    name: "Greataxe",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D12), DamageType.SLASHING),
    properties: [WeaponProperty.HEAVY, WeaponProperty.TWO_HANDED],
    mastery: WeaponMastery.CLEAVE,
    weightLb: 7,
    costCp: 3000,
  });

  static readonly GREATSWORD = new Weapon({
    id: "greatsword",
    name: "Greatsword",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(2, D6), DamageType.SLASHING),
    properties: [WeaponProperty.HEAVY, WeaponProperty.TWO_HANDED],
    mastery: WeaponMastery.GRAZE,
    weightLb: 6,
    costCp: 5000,
  });

  static readonly HALBERD = new Weapon({
    id: "halberd",
    name: "Halberd",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D10), DamageType.SLASHING),
    properties: [WeaponProperty.HEAVY, WeaponProperty.REACH, WeaponProperty.TWO_HANDED],
    mastery: WeaponMastery.CLEAVE,
    weightLb: 6,
    costCp: 2000,
  });

  static readonly LANCE = new Weapon({
    id: "lance",
    name: "Lance",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D10), DamageType.PIERCING),
    properties: [WeaponProperty.HEAVY, WeaponProperty.REACH, WeaponProperty.TWO_HANDED],
    twoHanded: "unmounted",
    mastery: WeaponMastery.TOPPLE,
    weightLb: 6,
    costCp: 1000,
  });

  static readonly LONGSWORD = new Weapon({
    id: "longsword",
    name: "Longsword",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.SLASHING),
    versatileDamage: damage(dice(1, D10), DamageType.SLASHING),
    properties: [WeaponProperty.VERSATILE],
    mastery: WeaponMastery.SAP,
    weightLb: 3,
    costCp: 1500,
  });

  static readonly MAUL = new Weapon({
    id: "maul",
    name: "Maul",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(2, D6), DamageType.BLUDGEONING),
    properties: [WeaponProperty.HEAVY, WeaponProperty.TWO_HANDED],
    mastery: WeaponMastery.TOPPLE,
    weightLb: 10,
    costCp: 1000,
  });

  static readonly MORNINGSTAR = new Weapon({
    id: "morningstar",
    name: "Morningstar",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.PIERCING),
    mastery: WeaponMastery.SAP,
    weightLb: 4,
    costCp: 1500,
  });

  static readonly PIKE = new Weapon({
    id: "pike",
    name: "Pike",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D10), DamageType.PIERCING),
    properties: [WeaponProperty.HEAVY, WeaponProperty.REACH, WeaponProperty.TWO_HANDED],
    mastery: WeaponMastery.PUSH,
    weightLb: 18,
    costCp: 500,
  });

  static readonly RAPIER = new Weapon({
    id: "rapier",
    name: "Rapier",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.PIERCING),
    properties: [WeaponProperty.FINESSE],
    mastery: WeaponMastery.VEX,
    weightLb: 2,
    costCp: 2500,
  });

  static readonly SCIMITAR = new Weapon({
    id: "scimitar",
    name: "Scimitar",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D6), DamageType.SLASHING),
    properties: [WeaponProperty.FINESSE, WeaponProperty.LIGHT],
    mastery: WeaponMastery.NICK,
    weightLb: 3,
    costCp: 2500,
  });

  static readonly SHORTSWORD = new Weapon({
    id: "shortsword",
    name: "Shortsword",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D6), DamageType.PIERCING),
    properties: [WeaponProperty.FINESSE, WeaponProperty.LIGHT],
    mastery: WeaponMastery.VEX,
    weightLb: 2,
    costCp: 1000,
  });

  static readonly TRIDENT = new Weapon({
    id: "trident",
    name: "Trident",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.PIERCING),
    versatileDamage: damage(dice(1, D10), DamageType.PIERCING),
    properties: [WeaponProperty.THROWN, WeaponProperty.RANGE, WeaponProperty.VERSATILE],
    range: { normal: 20, long: 60 },
    mastery: WeaponMastery.TOPPLE,
    weightLb: 4,
    costCp: 500,
  });

  static readonly WARHAMMER = new Weapon({
    id: "warhammer",
    name: "Warhammer",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.BLUDGEONING),
    versatileDamage: damage(dice(1, D10), DamageType.BLUDGEONING),
    properties: [WeaponProperty.VERSATILE],
    mastery: WeaponMastery.PUSH,
    weightLb: 5,
    costCp: 1500,
  });

  static readonly WAR_PICK = new Weapon({
    id: "war-pick",
    name: "War Pick",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.PIERCING),
    versatileDamage: damage(dice(1, D10), DamageType.PIERCING),
    properties: [WeaponProperty.VERSATILE],
    mastery: WeaponMastery.SAP,
    weightLb: 2,
    costCp: 500,
  });

  static readonly WHIP = new Weapon({
    id: "whip",
    name: "Whip",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D4), DamageType.SLASHING),
    properties: [WeaponProperty.FINESSE, WeaponProperty.REACH],
    mastery: WeaponMastery.SLOW,
    weightLb: 3,
    costCp: 200,
  });

  static readonly BLOWGUN = new Weapon({
    id: "blowgun",
    name: "Blowgun",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice().plus(1), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.LOADING],
    range: { normal: 25, long: 100 },
    ammunitionType: "Needle",
    mastery: WeaponMastery.VEX,
    weightLb: 1,
    costCp: 1000,
  });

  static readonly HAND_CROSSBOW = new Weapon({
    id: "hand-crossbow",
    name: "Hand Crossbow",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D6), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.LIGHT, WeaponProperty.LOADING],
    range: { normal: 30, long: 120 },
    ammunitionType: "Bolt",
    mastery: WeaponMastery.VEX,
    weightLb: 3,
    costCp: 7500,
  });

  static readonly HEAVY_CROSSBOW = new Weapon({
    id: "heavy-crossbow",
    name: "Heavy Crossbow",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D10), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.HEAVY, WeaponProperty.LOADING, WeaponProperty.TWO_HANDED],
    range: { normal: 100, long: 400 },
    ammunitionType: "Bolt",
    mastery: WeaponMastery.PUSH,
    weightLb: 18,
    costCp: 5000,
  });

  static readonly LONGBOW = new Weapon({
    id: "longbow",
    name: "Longbow",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D8), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.HEAVY, WeaponProperty.TWO_HANDED],
    range: { normal: 150, long: 600 },
    ammunitionType: "Arrow",
    mastery: WeaponMastery.SLOW,
    weightLb: 2,
    costCp: 5000,
  });

  static readonly MUSKET = new Weapon({
    id: "musket",
    name: "Musket",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D12), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.LOADING, WeaponProperty.TWO_HANDED],
    range: { normal: 40, long: 120 },
    ammunitionType: "Bullet",
    mastery: WeaponMastery.SLOW,
    weightLb: 10,
    costCp: 50000,
  });

  static readonly PISTOL = new Weapon({
    id: "pistol",
    name: "Pistol",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.RANGED,
    damage: damage(dice(1, D10), DamageType.PIERCING),
    properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.LOADING],
    range: { normal: 30, long: 90 },
    ammunitionType: "Bullet",
    mastery: WeaponMastery.VEX,
    weightLb: 3,
    costCp: 25000,
  });

  static readonly SRD_ALL: readonly Weapon[] = Object.freeze([
    Weapon.CLUB,
    Weapon.DAGGER,
    Weapon.GREATCLUB,
    Weapon.HANDAXE,
    Weapon.JAVELIN,
    Weapon.LIGHT_HAMMER,
    Weapon.MACE,
    Weapon.QUARTERSTAFF,
    Weapon.SICKLE,
    Weapon.SPEAR,
    Weapon.DART,
    Weapon.LIGHT_CROSSBOW,
    Weapon.SHORTBOW,
    Weapon.SLING,
    Weapon.BATTLEAXE,
    Weapon.FLAIL,
    Weapon.GLAIVE,
    Weapon.GREATAXE,
    Weapon.GREATSWORD,
    Weapon.HALBERD,
    Weapon.LANCE,
    Weapon.LONGSWORD,
    Weapon.MAUL,
    Weapon.MORNINGSTAR,
    Weapon.PIKE,
    Weapon.RAPIER,
    Weapon.SCIMITAR,
    Weapon.SHORTSWORD,
    Weapon.TRIDENT,
    Weapon.WARHAMMER,
    Weapon.WAR_PICK,
    Weapon.WHIP,
    Weapon.BLOWGUN,
    Weapon.HAND_CROSSBOW,
    Weapon.HEAVY_CROSSBOW,
    Weapon.LONGBOW,
    Weapon.MUSKET,
    Weapon.PISTOL,
  ]);
}
