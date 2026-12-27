import { assertOneOf } from "../internal/validation.js";

export enum Ability {
  STR = "strength",
  DEX = "dexterity",
  CON = "constitution",
  INT = "intelligence",
  WIS = "wisdom",
  CHA = "charisma",
}

export const ALL_ABILITIES = Object.freeze([
  Ability.STR,
  Ability.DEX,
  Ability.CON,
  Ability.INT,
  Ability.WIS,
  Ability.CHA,
] as const);

const ABILITY_SET: ReadonlySet<string> = new Set(ALL_ABILITIES);

export function assertAbility(value: Ability): void {
  assertOneOf(value, ABILITY_SET, "ability");
}
