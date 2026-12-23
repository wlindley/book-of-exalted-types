import type { Die } from "./die.js";
import type { RandomGenerator } from "./random.js";
import type { DiceGroupResult } from "./roll-result.js";

export interface RollTerm {
  apply(
    rng: RandomGenerator,
    groups: DiceGroupResult[],
    modifiers: number[],
  ): void;
}

export class DiceGroupTerm implements RollTerm {
  readonly #count: number;
  readonly #die: Die;
  readonly #sign: 1 | -1;

  constructor(count: number, die: Die, sign: 1 | -1) {
    this.#count = count;
    this.#die = die;
    this.#sign = sign;
  }

  apply(rng: RandomGenerator, groups: DiceGroupResult[]): void {
    const rolls: number[] = [];
    for (let i = 0; i < this.#count; i++) {
      rolls.push(this.#die.roll(rng));
    }
    groups.push({ die: this.#die, rolls, sign: this.#sign });
  }
}

export class ModifierTerm implements RollTerm {
  readonly #value: number;

  constructor(value: number) {
    this.#value = value;
  }

  apply(
    _rng: RandomGenerator,
    _groups: DiceGroupResult[],
    modifiers: number[],
  ): void {
    modifiers.push(this.#value);
  }
}
