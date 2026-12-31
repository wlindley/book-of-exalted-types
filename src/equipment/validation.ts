import { assertSafeIntegerAtLeast } from "../internal/validation.js";

export function assertNonEmptyString(value: string, name: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new RangeError(`${name} must be a non-empty string`);
  }
  return trimmed;
}

export function assertNonNegativeFinite(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number, received ${value}`);
  }
  return value + 0;
}

export function validateOptionalCostCp(costCp: number | undefined): number | undefined {
  if (costCp === undefined) return undefined;
  assertSafeIntegerAtLeast(costCp, 0, "costCp");
  return costCp + 0;
}
