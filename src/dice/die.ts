import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import { defaultRandom, type RandomGenerator } from "./random.js";

export class Die {
  readonly sides: number;

  constructor(sides: number) {
    assertSafeIntegerAtLeast(sides, 1, "sides");
    this.sides = sides;
    Object.freeze(this);
  }

  roll(rng: RandomGenerator = defaultRandom): number {
    const value = rng.nextInt(1, this.sides);
    if (!Number.isSafeInteger(value) || value < 1 || value > this.sides) {
      throw new RangeError(
        `RandomGenerator returned ${value}, expected an integer in [1, ${this.sides}]`,
      );
    }
    return value;
  }
}

export function assertDie(die: unknown): asserts die is Die {
  if (!(die instanceof Die)) {
    throw new TypeError("die must be a Die");
  }
}

export const D4 = new Die(4);
export const D6 = new Die(6);
export const D8 = new Die(8);
export const D10 = new Die(10);
export const D12 = new Die(12);
export const D20 = new Die(20);
export const D100 = new Die(100);
