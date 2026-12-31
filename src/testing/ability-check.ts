import { type Ability, ProficiencyBonus } from "../abilities/index.js";
import { AbilityCheckProfile, skills, type Skills } from "../skills/index.js";
import { abilityScores } from "./ability-scores.js";

export function abilityCheckProfile(
  options: { abilities?: Partial<Record<Ability, number>>; skills?: Skills; pb?: number } = {},
): AbilityCheckProfile {
  return new AbilityCheckProfile({
    abilities: abilityScores(options.abilities),
    proficiencyBonus: new ProficiencyBonus(options.pb ?? 2),
    skills: options.skills ?? skills(),
  });
}
