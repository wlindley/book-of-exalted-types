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

export function assertOneOf<T extends string>(
  value: T,
  allowed: ReadonlySet<string>,
  label: string,
): void {
  if (!allowed.has(value)) {
    throw new RangeError(`Unknown ${label}: ${String(value)}`);
  }
}
