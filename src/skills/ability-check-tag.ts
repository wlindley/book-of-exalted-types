import { normalizeName } from "../internal/normalize.js";

export const AbilityCheckTag = Object.freeze({
  SIGHT: "sight", HEARING: "hearing", INITIATIVE: "initiative", SOCIAL: "social",
} as const);

export const STANDARD_ABILITY_CHECK_TAGS = Object.freeze([
  AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING, AbilityCheckTag.INITIATIVE, AbilityCheckTag.SOCIAL,
] as const);

export type StandardAbilityCheckTag = (typeof STANDARD_ABILITY_CHECK_TAGS)[number];

declare const abilityCheckTagBrand: unique symbol;

export type CustomAbilityCheckTag = string & { readonly [abilityCheckTagBrand]: "AbilityCheckTag" };

export type AbilityCheckTag = StandardAbilityCheckTag | CustomAbilityCheckTag;

const STANDARD_SET: ReadonlySet<string> = new Set(STANDARD_ABILITY_CHECK_TAGS);
export const EMPTY_ABILITY_CHECK_TAGS: readonly AbilityCheckTag[] = Object.freeze([]);

export function abilityCheckTag(name: string): AbilityCheckTag {
  return normalizeName(name, "AbilityCheckTag") as AbilityCheckTag;
}

export function isStandardAbilityCheckTag(value: AbilityCheckTag): value is StandardAbilityCheckTag {
  return STANDARD_SET.has(value);
}

export function normalizeAbilityCheckTags(tags?: readonly AbilityCheckTag[]): readonly AbilityCheckTag[] {
  return tags === undefined || tags.length === 0 ? EMPTY_ABILITY_CHECK_TAGS : Object.freeze([...new Set(tags.map(abilityCheckTag))]);
}

export function mergeAbilityCheckTags(
  existing: readonly AbilityCheckTag[],
  incoming: AbilityCheckTag | readonly AbilityCheckTag[],
): readonly AbilityCheckTag[] {
  const list = typeof incoming === "string" ? [incoming] : incoming;
  if (list.length === 0) return existing;
  const seen = new Set<AbilityCheckTag>(existing);
  const added: AbilityCheckTag[] = [];
  for (const tag of list) {
    const normalized = abilityCheckTag(tag);
    if (!seen.has(normalized)) {
      seen.add(normalized);
      added.push(normalized);
    }
  }
  return added.length === 0 ? existing : Object.freeze([...existing, ...added]);
}
