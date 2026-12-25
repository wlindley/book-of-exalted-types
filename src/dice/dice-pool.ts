import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { Die } from "./die.js";
import { defaultRandom, type RandomGenerator } from "./random.js";
import { RollResult, type DiceGroupResult } from "./roll-result.js";

export interface DiceGroup {
  readonly count: number;
  readonly die: Die;
  readonly sign: 1 | -1;
}

function freezeGroup(group: DiceGroup): DiceGroup {
  assertSafeIntegerAtLeast(group.count, 1, "count");
  return Object.freeze({
    count: group.count,
    die: group.die,
    sign: group.sign,
  });
}

function validateModifier(modifier: number): number {
  assertSafeInteger(modifier, "modifier");
  return modifier + 0;
}

function doubleGroup(group: DiceGroup): DiceGroup {
  if (group.sign < 0) {
    return group;
  }
  const doubled = group.count * 2;
  if (!Number.isSafeInteger(doubled)) {
    throw new RangeError(`doubled count must be a safe integer, received ${doubled}`);
  }
  return Object.freeze({ count: doubled, die: group.die, sign: 1 });
}

function rollGroup(group: DiceGroup, rng: RandomGenerator): DiceGroupResult {
  const rolls: number[] = [];
  for (let i = 0; i < group.count; i++) {
    rolls.push(group.die.roll(rng));
  }
  return { die: group.die, rolls, sign: group.sign };
}

export class DicePool {
  readonly groups: readonly DiceGroup[];
  readonly modifiers: readonly number[];

  constructor(
    groups: readonly DiceGroup[] = [],
    modifiers: readonly number[] = [],
  ) {
    this.groups = Object.freeze(groups.map(freezeGroup));
    this.modifiers = Object.freeze(modifiers.map(validateModifier));
    Object.freeze(this);
  }

  #addDice(count: number, die: Die, sign: 1 | -1): DicePool {
    assertSafeIntegerAtLeast(count, 0, "count");
    if (count === 0) {
      return this;
    }
    return new DicePool([...this.groups, { count, die, sign }], this.modifiers);
  }

  #addModifier(modifier: number, sign: 1 | -1): DicePool {
    assertSafeInteger(modifier, "modifier");
    if (modifier === 0) {
      return this;
    }
    return new DicePool(this.groups, [...this.modifiers, sign * modifier]);
  }

  plus(modifier: number): DicePool;
  plus(count: number, die: Die): DicePool;
  plus(countOrModifier: number, die?: Die): DicePool {
    if (die !== undefined) {
      return this.#addDice(countOrModifier, die, 1);
    }
    return this.#addModifier(countOrModifier, 1);
  }

  minus(modifier: number): DicePool;
  minus(count: number, die: Die): DicePool;
  minus(countOrModifier: number, die?: Die): DicePool {
    if (die !== undefined) {
      return this.#addDice(countOrModifier, die, -1);
    }
    return this.#addModifier(countOrModifier, -1);
  }

  doubleDice(): DicePool {
    const doubled = this.groups.map(doubleGroup);
    if (doubled.every((group, index) => group === this.groups[index])) {
      return this;
    }
    return new DicePool(doubled, this.modifiers);
  }

  roll(rng: RandomGenerator = defaultRandom): RollResult {
    const groups = this.groups.map((group) => rollGroup(group, rng));
    return new RollResult(groups, this.modifiers);
  }
}

const EMPTY_DICE_POOL = new DicePool();

export function dice(): DicePool;
export function dice(count: number, die: Die): DicePool;
export function dice(count?: number, die?: Die): DicePool {
  if (count !== undefined && die !== undefined) {
    return EMPTY_DICE_POOL.plus(count, die);
  }
  return EMPTY_DICE_POOL;
}
