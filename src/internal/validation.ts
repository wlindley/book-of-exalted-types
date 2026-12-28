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

export function assertObject(value: unknown, label: string): void {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }
}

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
