import type { Die } from "./die.js";

export interface DiceGroupResult {
  readonly die: Die;
  readonly rolls: readonly number[];
  readonly sign: 1 | -1;
}

function freezeGroup(group: DiceGroupResult): DiceGroupResult {
  return Object.freeze({
    die: group.die,
    rolls: Object.freeze([...group.rolls]),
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

  constructor(groups: readonly DiceGroupResult[], modifiers: readonly number[]) {
    this.groups = Object.freeze(groups.map(freezeGroup));
    this.modifiers = Object.freeze([...modifiers]);
    Object.freeze(this);
  }

  get diceTotal(): number {
    let total = 0;
    for (const group of this.groups) {
      total += group.sign * sum(group.rolls);
    }
    return total + 0;
  }

  get modifierTotal(): number {
    return sum(this.modifiers);
  }

  get total(): number {
    return this.diceTotal + this.modifierTotal;
  }
}
