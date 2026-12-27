import { assertIntegerInRange, assertObject } from "../internal/validation.js";
import { assertDie, type Die } from "./die.js";
import { assertArray, assertSign, normalizeModifiers } from "./validation.js";

export interface DiceGroupResult {
  readonly die: Die;
  readonly rolls: readonly number[];
  readonly sign: 1 | -1;
}

function freezeGroup(group: DiceGroupResult): DiceGroupResult {
  assertObject(group, "group");
  assertDie(group.die);
  assertSign(group.sign);
  assertArray(group.rolls, "rolls");
  if (group.rolls.length === 0) {
    throw new RangeError("rolls must contain at least one die roll");
  }
  const rolls = Array.from(group.rolls, (roll) => {
    assertIntegerInRange(roll, 1, group.die.sides, "roll");
    return roll;
  });
  return Object.freeze({
    die: group.die,
    rolls: Object.freeze(rolls),
    sign: group.sign,
  });
}

function sum(values: readonly number[]): number {
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return total;
}

export class RollResult {
  readonly groups: readonly DiceGroupResult[];
  readonly modifiers: readonly number[];

  constructor(
    groups: readonly DiceGroupResult[] = [],
    modifiers: readonly number[] = [],
  ) {
    assertArray(groups, "groups");
    this.groups = Object.freeze(Array.from(groups, freezeGroup));
    this.modifiers = normalizeModifiers(modifiers);
    Object.freeze(this);
  }

  get diceTotal(): number {
    let total = 0;
    for (const group of this.groups) {
      total += group.sign * sum(group.rolls);
    }
    return total;
  }

  get modifierTotal(): number {
    return sum(this.modifiers);
  }

  get total(): number {
    return this.diceTotal + this.modifierTotal;
  }
}
