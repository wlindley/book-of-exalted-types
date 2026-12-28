import { assertArray, assertSafeInteger } from "../internal/validation.js";

export function normalizeModifiers(modifiers: readonly number[]): readonly number[] {
  assertArray(modifiers, "modifiers");
  const normalized: number[] = [];
  for (const modifier of modifiers) {
    assertSafeInteger(modifier, "modifier");
    if (modifier !== 0) {
      normalized.push(modifier);
    }
  }
  return Object.freeze(normalized);
}
