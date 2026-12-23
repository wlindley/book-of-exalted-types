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

export function assertD20Face(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 1 || value > 20) {
    throw new RangeError(
      `${name} must be an integer between 1 and 20, received ${value}`,
    );
  }
}

export function assertSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer, received ${value}`);
  }
}

export function assertSlotIndex(index: number, length: number): void {
  if (!Number.isSafeInteger(index) || index < 0 || index >= length) {
    throw new RangeError(
      `slotIndex must be an integer between 0 and ${length - 1}, received ${index}`,
    );
  }
}

export function assertValidPriority(priority: number): void {
  if (!Number.isFinite(priority)) {
    throw new RangeError(`priority must be a finite number, received ${priority}`);
  }
}




