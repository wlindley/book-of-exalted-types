import { Ability, AbilityScores } from "../abilities/index.js";

export function abilityScores(overrides: Partial<Record<Ability, number>> = {}): AbilityScores {
  return new AbilityScores({
    [Ability.STR]: 10, [Ability.DEX]: 10, [Ability.CON]: 10,
    [Ability.INT]: 10, [Ability.WIS]: 10, [Ability.CHA]: 10,
    ...overrides,
  });
}
