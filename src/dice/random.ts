import { assertSafeInteger } from "../internal/validation.js";

export interface RandomGenerator {
  nextInt(min: number, max: number): number;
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
    return Math.floor(Math.random() * span) + min;
  }
}

export const defaultRandom: RandomGenerator = new SystemRandom();
