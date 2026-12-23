import type { Die } from "./die.js";
import { defaultRandom, type RandomGenerator } from "./random.js";
import { RollResult, type DiceGroupResult } from "./roll-result.js";
import { DiceGroupTerm, ModifierTerm, type RollTerm } from "./roll-term.js";

function assertNonNegativeSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer, received ${value}`);
  }
}

function assertSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer, received ${value}`);
  }
}

export class DicePool {
  readonly #terms: readonly RollTerm[];

  constructor(terms: readonly RollTerm[] = []) {
    this.#terms = Object.freeze([...terms]);
    Object.freeze(this);
  }

  #addDice(count: number, die: Die, sign: 1 | -1): DicePool {
    assertNonNegativeSafeInteger(count, "count");
    if (count === 0) {
      return this;
    }
    return new DicePool([...this.#terms, new DiceGroupTerm(count, die, sign)]);
  }

  plus(modifier: number): DicePool;
  plus(count: number, die: Die): DicePool;
  plus(countOrModifier: number, die?: Die): DicePool {
    if (die !== undefined) {
      return this.#addDice(countOrModifier, die, 1);
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) {
      return this;
    }
    return new DicePool([...this.#terms, new ModifierTerm(countOrModifier + 0)]);
  }

  minus(modifier: number): DicePool;
  minus(count: number, die: Die): DicePool;
  minus(countOrModifier: number, die?: Die): DicePool {
    if (die !== undefined) {
      return this.#addDice(countOrModifier, die, -1);
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) {
      return this;
    }
    return this.plus(-countOrModifier);
  }

  doubleDice(): DicePool {
    const doubled = this.#terms.map((term) => term.doubleDice());
    if (doubled.every((term, index) => term === this.#terms[index])) {
      return this;
    }
    return new DicePool(doubled);
  }

  roll(rng: RandomGenerator = defaultRandom): RollResult {
    const groups: DiceGroupResult[] = [];
    const modifiers: number[] = [];
    for (const term of this.#terms) {
      term.apply(rng, groups, modifiers);
    }
    return new RollResult(groups, modifiers);
  }
}

export function dice(): DicePool;
export function dice(count: number, die: Die): DicePool;
export function dice(count?: number, die?: Die): DicePool {
  const empty = new DicePool();
  if (count !== undefined && die !== undefined) {
    return empty.plus(count, die);
  }
  return empty;
}
