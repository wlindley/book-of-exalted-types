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

export function assertSlotIndex(index: number, length: number): void {
  if (!Number.isSafeInteger(index) || index < 0 || index >= length) {
    throw new RangeError(
      `slotIndex must be an integer between 0 and ${length - 1}, received ${index}`,
    );
  }
}
