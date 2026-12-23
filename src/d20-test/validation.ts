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

export function assertExactLength(
  values: readonly unknown[],
  expected: number,
  name: string,
): void {
  if (values.length !== expected) {
    throw new RangeError(
      `${name} must have length ${expected}, received ${values.length}`,
    );
  }
}
