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
