import { dice, type Die, type RandomGenerator } from "../dice/index.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "./validation.js";

export interface AppliedModifier {
  readonly source?: string;
  readonly total: number;
}

export interface ModifierSpec {
  readonly source?: string;
  roll(rng: RandomGenerator): AppliedModifier;
}

function assertValidRolls(die: Die, rolls: readonly number[]): void {
  if (rolls.length === 0) {
    throw new RangeError("rolls must contain at least one rolled die value");
  }
  for (const roll of rolls) {
    if (!Number.isSafeInteger(roll) || roll < 1 || roll > die.sides) {
      throw new RangeError(
        `roll must be an integer between 1 and ${die.sides}, received ${roll}`,
      );
    }
  }
}

export class AppliedFlatModifier implements AppliedModifier {
  readonly value: number;
  readonly source?: string;

  constructor(value: number, source?: string) {
    assertSafeInteger(value, "value");
    this.value = value + 0;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  get total(): number {
    return this.value;
  }
}

export class AppliedDiceModifier implements AppliedModifier {
  readonly die: Die;
  readonly rolls: readonly number[];
  readonly sign: 1 | -1;
  readonly source?: string;

  constructor(die: Die, rolls: readonly number[], sign: 1 | -1, source?: string) {
    assertValidRolls(die, rolls);
    this.die = die;
    this.rolls = Object.freeze([...rolls]);
    this.sign = sign;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  get total(): number {
    let sum = 0;
    for (const roll of this.rolls) {
      sum += roll;
    }
    return this.sign * sum + 0;
  }
}

export class FlatModifierSpec implements ModifierSpec {
  readonly value: number;
  readonly source?: string;

  constructor(value: number, source?: string) {
    assertSafeInteger(value, "value");
    this.value = value + 0;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  roll(_rng: RandomGenerator): AppliedFlatModifier {
    return new AppliedFlatModifier(this.value, this.source);
  }
}

export class DiceModifierSpec implements ModifierSpec {
  readonly count: number;
  readonly die: Die;
  readonly sign: 1 | -1;
  readonly source?: string;

  constructor(count: number, die: Die, sign: 1 | -1, source?: string) {
    assertSafeIntegerAtLeast(count, 1, "count");
    this.count = count;
    this.die = die;
    this.sign = sign;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  roll(rng: RandomGenerator): AppliedDiceModifier {
    const rolled = dice(this.count, this.die).roll(rng);
    return new AppliedDiceModifier(
      this.die,
      rolled.groups[0]!.rolls,
      this.sign,
      this.source,
    );
  }
}
