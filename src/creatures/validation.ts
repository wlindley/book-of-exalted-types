import { normalizeName } from "../internal/normalize.js";

const EMPTY_TAGS: readonly string[] = Object.freeze([]);

export function assertNonEmptyString(value: string, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new RangeError(`${label} must be a non-empty string`);
  }
  return trimmed;
}

export function normalizeTags(tags: readonly string[] | undefined): readonly string[] {
  if (tags === undefined || tags.length === 0) {
    return EMPTY_TAGS;
  }
  const seen: string[] = [];
  for (const tag of tags) {
    const normalized = normalizeName(tag, "Creature tag");
    if (!seen.includes(normalized)) {
      seen.push(normalized);
    }
  }
  return Object.freeze(seen);
}
