import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import { ALL_ABILITIES, Ability } from "./ability.js";
import type { AbilityScoreLookup } from "./ability-scores.js";

export type PartialAbilityScoresInit = Readonly<Partial<Record<Ability, number>>>;

function validateOptionalScore(
  init: PartialAbilityScoresInit,
  ability: Ability,
): number | undefined {
  const score = init[ability];
  if (score !== undefined) {
    assertSafeIntegerAtLeast(score, 1, ability);
  }
  return score;
}

export class PartialAbilityScores implements AbilityScoreLookup {
  declare readonly strength?: number;
  declare readonly dexterity?: number;
  declare readonly constitution?: number;
  declare readonly intelligence?: number;
  declare readonly wisdom?: number;
  declare readonly charisma?: number;

  constructor(init: PartialAbilityScoresInit = {}) {
    const str = validateOptionalScore(init, Ability.STR);
    if (str !== undefined) this.strength = str;
    const dex = validateOptionalScore(init, Ability.DEX);
    if (dex !== undefined) this.dexterity = dex;
    const con = validateOptionalScore(init, Ability.CON);
    if (con !== undefined) this.constitution = con;
    const int = validateOptionalScore(init, Ability.INT);
    if (int !== undefined) this.intelligence = int;
    const wis = validateOptionalScore(init, Ability.WIS);
    if (wis !== undefined) this.wisdom = wis;
    const cha = validateOptionalScore(init, Ability.CHA);
    if (cha !== undefined) this.charisma = cha;
    Object.freeze(this);
  }

  has(ability: Ability): boolean {
    return this[ability] !== undefined;
  }

  value(ability: Ability): number | undefined {
    return this[ability];
  }

  modifier(ability: Ability): number | undefined {
    const score = this[ability];
    return score !== undefined ? Math.floor((score - 10) / 2) : undefined;
  }

  with(ability: Ability, score: number): PartialAbilityScores {
    assertSafeIntegerAtLeast(score, 1, ability);
    if (this[ability] === score) {
      return this;
    }
    return new PartialAbilityScores({ ...this.#toInit(), [ability]: score });
  }

  without(ability: Ability): PartialAbilityScores {
    if (this[ability] === undefined) {
      return this;
    }
    const next = this.#toInit();
    delete next[ability];
    return new PartialAbilityScores(next);
  }

  #toInit(): Partial<Record<Ability, number>> {
    const init: Partial<Record<Ability, number>> = {};
    for (const ability of ALL_ABILITIES) {
      const score = this[ability];
      if (score !== undefined) {
        init[ability] = score;
      }
    }
    return init;
  }
}

const EMPTY_PARTIAL_ABILITY_SCORES = new PartialAbilityScores();

export function partialAbilityScores(): PartialAbilityScores {
  return EMPTY_PARTIAL_ABILITY_SCORES;
}
