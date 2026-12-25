import { normalizeName } from "../internal/normalize.js";

export const STANDARD_DAMAGE_TYPES = Object.freeze([
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder",
] as const);

export type StandardDamageType = (typeof STANDARD_DAMAGE_TYPES)[number];

declare const damageTypeBrand: unique symbol;

export type CustomDamageType = string & {
  readonly [damageTypeBrand]: "DamageType";
};

export type DamageType = StandardDamageType | CustomDamageType;

export function damageType(name: string): DamageType {
  return normalizeName(name, "DamageType") as DamageType;
}
