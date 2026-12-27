import { Ability, AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { AbilityCheckProfile, skills, type Skills } from "../skills/index.js";

export function abilityScores(overrides: Partial<Record<Ability, number>> = {}): AbilityScores {
  return new AbilityScores({
    [Ability.STR]: 10, [Ability.DEX]: 10, [Ability.CON]: 10,
    [Ability.INT]: 10, [Ability.WIS]: 10, [Ability.CHA]: 10,
    ...overrides,
  });
}

export function abilityCheckProfile(
  options: { abilities?: Partial<Record<Ability, number>>; skills?: Skills; pb?: number } = {},
): AbilityCheckProfile {
  return new AbilityCheckProfile({
    abilities: abilityScores(options.abilities),
    proficiencyBonus: new ProficiencyBonus(options.pb ?? 2),
    skills: options.skills ?? skills(),
  });
}
