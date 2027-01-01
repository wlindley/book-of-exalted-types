export function assertSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer, received ${value}`);
  }
}

export function assertSafeIntegerAtLeast(
  value: number,
  min: number,
  name: string,
): void {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new RangeError(
      `${name} must be a safe integer >= ${min}, received ${value}`,
    );
  }
}

export function assertIntegerInRange(
  value: number,
  min: number,
  max: number,
  name: string,
): void {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(
      `${name} must be an integer between ${min} and ${max}, received ${value}`,
    );
  }
}

export function assertNonNegativeFinite(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number, received ${value}`);
  }
  return value + 0;
}

export function assertD20Face(value: number, name: string): void {
  assertIntegerInRange(value, 1, 20, name);
}

export function assertNonEmptyString(value: string, name: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new RangeError(`${name} must be a non-empty string`);
  }
  return trimmed;
}
