import { assertSafeInteger } from "../internal/validation.js";

export function assertArray(value: unknown, label: string): asserts value is readonly unknown[] {
  if (!Array.isArray(value)) {
    throw new TypeError(`${label} must be an array`);
  }
}

export function assertSign(sign: number): void {
  if (sign !== 1 && sign !== -1) {
    throw new RangeError(`sign must be 1 or -1, received ${sign}`);
  }
}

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
