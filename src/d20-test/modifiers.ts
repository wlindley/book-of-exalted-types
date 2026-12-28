import { Die, dice, type RandomGenerator } from "../dice/index.js";
import {
  assertSafeInteger,
  assertSafeIntegerAtLeast,
  assertSign,
} from "../internal/validation.js";

export interface AppliedModifier {
  readonly kind?: string;
  readonly source?: string;
  readonly total: number;
}

export interface ModifierSpec {
  readonly kind?: string;
  readonly source?: string;
  roll(rng: RandomGenerator): AppliedModifier;
}

export let createAppliedFlatModifier!: (
  value: number,
  source?: string,
) => AppliedFlatModifier;

export class AppliedFlatModifier implements AppliedModifier {
  readonly kind = "flat" as const;
  readonly value: number;
  readonly source?: string;

  private constructor(value: number, source?: string) {
    this.value = value + 0;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  static {
    createAppliedFlatModifier = (value, source) => new AppliedFlatModifier(value, source);
  }

  get total(): number {
    return this.value;
  }
}

let createAppliedDiceModifier!: (
  die: Die,
  rolls: readonly number[],
  sign: 1 | -1,
  source?: string,
) => AppliedDiceModifier;

export class AppliedDiceModifier implements AppliedModifier {
  readonly kind = "dice" as const;
  readonly die: Die;
  readonly rolls: readonly number[];
  readonly sign: 1 | -1;
  readonly source?: string;

  private constructor(die: Die, rolls: readonly number[], sign: 1 | -1, source?: string) {
    this.die = die;
    this.rolls = Object.freeze([...rolls]);
    this.sign = sign;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  static {
    createAppliedDiceModifier = (die, rolls, sign, source) =>
      new AppliedDiceModifier(die, rolls, sign, source);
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
  readonly kind = "flat" as const;
  readonly value: number;
  readonly source?: string;

  constructor(value: number, source?: string) {
    assertSafeInteger(value, "modifier");
    this.value = value + 0;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  roll(_rng: RandomGenerator): AppliedFlatModifier {
    return createAppliedFlatModifier(this.value, this.source);
  }
}

export class DiceModifierSpec implements ModifierSpec {
  readonly kind = "dice" as const;
  readonly count: number;
  readonly die: Die;
  readonly sign: 1 | -1;
  readonly source?: string;

  constructor(count: number, die: Die, sign: 1 | -1, source?: string) {
    assertSafeIntegerAtLeast(count, 1, "count");
    if (!(die instanceof Die)) {
      throw new TypeError("die must be a Die");
    }
    assertSign(sign);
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
    return createAppliedDiceModifier(
      this.die,
      rolled.groups[0]!.rolls,
      this.sign,
      this.source,
    );
  }
}
