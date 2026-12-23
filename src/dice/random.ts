export interface RandomGenerator {
  nextInt(min: number, max: number): number;
}

function assertSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer, received ${value}`);
  }
}

export class SystemRandom implements RandomGenerator {
  nextInt(min: number, max: number): number {
    assertSafeInteger(min, "min");
    assertSafeInteger(max, "max");
    if (min > max) {
      throw new RangeError(`min (${min}) must be less than or equal to max (${max})`);
    }
    const span = max - min + 1;
    if (!Number.isSafeInteger(span)) {
      throw new RangeError(`range [${min}, ${max}] exceeds safe integer span`);
    }
    const value = Math.floor(Math.random() * span) + min;
    return value + 0;
  }
}

export const defaultRandom: RandomGenerator = new SystemRandom();
