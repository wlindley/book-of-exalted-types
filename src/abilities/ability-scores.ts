import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import { ALL_ABILITIES, Ability, assertAbility } from "./ability.js";

export type AbilityScoresInit = Readonly<Record<Ability, number>>;

export class AbilityScores {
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

  scoreOf(ability: Ability): number {
    assertAbility(ability);
    return this[ability];
  }

  modifierOf(ability: Ability): number {
    return Math.floor((this.scoreOf(ability) - 10) / 2);
  }

  with(ability: Ability, score: number): AbilityScores {
    assertAbility(ability);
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
