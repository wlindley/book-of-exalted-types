import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import { ALL_ABILITIES, Ability } from "./ability.js";

export interface AbilityScoreLookup {
  value(ability: Ability): number | undefined;
  modifier(ability: Ability): number | undefined;
}

export type AbilityScoresInit = Readonly<Record<Ability, number>>;

export class AbilityScores implements AbilityScoreLookup {
  readonly strength: number;
  readonly dexterity: number;
  readonly constitution: number;
  readonly intelligence: number;
  readonly wisdom: number;
  readonly charisma: number;

  constructor(init: AbilityScoresInit) {
    for (const ability of ALL_ABILITIES) {
      assertSafeIntegerAtLeast(init[ability], 1, ability);
    }
    this.strength = init[Ability.STR];
    this.dexterity = init[Ability.DEX];
    this.constitution = init[Ability.CON];
    this.intelligence = init[Ability.INT];
    this.wisdom = init[Ability.WIS];
    this.charisma = init[Ability.CHA];
    Object.freeze(this);
  }

  value(ability: Ability): number {
    return this[ability];
  }

  modifier(ability: Ability): number {
    return Math.floor((this.value(ability) - 10) / 2);
  }

  with(ability: Ability, score: number): AbilityScores {
    assertSafeIntegerAtLeast(score, 1, ability);
    if (this[ability] === score) {
      return this;
    }
    return new AbilityScores({
      [Ability.STR]: this.strength,
      [Ability.DEX]: this.dexterity,
      [Ability.CON]: this.constitution,
      [Ability.INT]: this.intelligence,
      [Ability.WIS]: this.wisdom,
      [Ability.CHA]: this.charisma,
      [ability]: score,
    });
  }
}
