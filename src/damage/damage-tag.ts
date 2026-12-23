import { normalizeName } from "./normalize.js";

export const STANDARD_DAMAGE_TAGS = Object.freeze([
  "weapon",
  "spell",
  "unarmed",
  "magical",
  "silvered",
  "adamantine",
  "sneak-attack",
] as const);

export type StandardDamageTag = (typeof STANDARD_DAMAGE_TAGS)[number];

declare const damageTagBrand: unique symbol;

export type CustomDamageTag = string & {
  readonly [damageTagBrand]: "DamageTag";
};

export type DamageTag = StandardDamageTag | CustomDamageTag;

export function damageTag(name: string): DamageTag {
  return normalizeName(name, "DamageTag") as DamageTag;
}
