import { normalizeName } from "../internal/normalize.js";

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

export type TaggedFilter<T extends { readonly tags: readonly DamageTag[] }> =
  | DamageTag
  | ((item: T) => boolean);

export function dedupeTags(tags: readonly DamageTag[]): readonly DamageTag[] {
  return Object.freeze([...new Set(tags)]);
}

export function matchesTagFilter<T extends { readonly tags: readonly DamageTag[] }>(
  item: T,
  filter: TaggedFilter<T>,
): boolean {
  if (typeof filter === "function") {
    return filter(item);
  }
  return item.tags.includes(filter);
}
