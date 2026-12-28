import { normalizeName } from "../internal/normalize.js";
import { assertArray } from "../internal/validation.js";

export const DamageTag = Object.freeze({
  WEAPON: "weapon",
  SPELL: "spell",
  UNARMED: "unarmed",
  MAGICAL: "magical",
  SILVERED: "silvered",
  ADAMANTINE: "adamantine",
  SNEAK_ATTACK: "sneak attack",
} as const);

export const STANDARD_DAMAGE_TAGS = Object.freeze([
  DamageTag.WEAPON,
  DamageTag.SPELL,
  DamageTag.UNARMED,
  DamageTag.MAGICAL,
  DamageTag.SILVERED,
  DamageTag.ADAMANTINE,
  DamageTag.SNEAK_ATTACK,
] as const);

export type StandardDamageTag = (typeof STANDARD_DAMAGE_TAGS)[number];

declare const damageTagBrand: unique symbol;

export type CustomDamageTag = string & {
  readonly [damageTagBrand]: "DamageTag";
};

export type DamageTag = StandardDamageTag | CustomDamageTag;

const STANDARD_DAMAGE_TAG_SET: ReadonlySet<string> = new Set(STANDARD_DAMAGE_TAGS);

export function damageTag(name: string): DamageTag {
  return normalizeName(name, "DamageTag") as DamageTag;
}

export function isStandardDamageTag(value: DamageTag): value is StandardDamageTag {
  return STANDARD_DAMAGE_TAG_SET.has(value);
}

export type TaggedFilter<T extends { readonly tags: readonly DamageTag[] }> =
  | DamageTag
  | ((item: T) => boolean);

export function dedupeTags(tags: readonly DamageTag[]): readonly DamageTag[] {
  assertArray(tags, "tags");
  return Object.freeze([...new Set(Array.from(tags, damageTag))]);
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
