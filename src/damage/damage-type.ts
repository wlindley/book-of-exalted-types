import { normalizeName } from "../internal/normalize.js";

export const DamageType = Object.freeze({
  ACID: "acid",
  BLUDGEONING: "bludgeoning",
  COLD: "cold",
  FIRE: "fire",
  FORCE: "force",
  LIGHTNING: "lightning",
  NECROTIC: "necrotic",
  PIERCING: "piercing",
  POISON: "poison",
  PSYCHIC: "psychic",
  RADIANT: "radiant",
  SLASHING: "slashing",
  THUNDER: "thunder",
} as const);

export const STANDARD_DAMAGE_TYPES = Object.freeze([
  DamageType.ACID,
  DamageType.BLUDGEONING,
  DamageType.COLD,
  DamageType.FIRE,
  DamageType.FORCE,
  DamageType.LIGHTNING,
  DamageType.NECROTIC,
  DamageType.PIERCING,
  DamageType.POISON,
  DamageType.PSYCHIC,
  DamageType.RADIANT,
  DamageType.SLASHING,
  DamageType.THUNDER,
] as const);

export type StandardDamageType = (typeof STANDARD_DAMAGE_TYPES)[number];

declare const damageTypeBrand: unique symbol;

export type CustomDamageType = string & {
  readonly [damageTypeBrand]: "DamageType";
};

export type DamageType = StandardDamageType | CustomDamageType;

const STANDARD_DAMAGE_TYPE_SET: ReadonlySet<string> = new Set(STANDARD_DAMAGE_TYPES);

export function damageType(name: string): DamageType {
  return normalizeName(name, "DamageType") as DamageType;
}

export function isStandardDamageType(value: DamageType): value is StandardDamageType {
  return STANDARD_DAMAGE_TYPE_SET.has(value);
}
