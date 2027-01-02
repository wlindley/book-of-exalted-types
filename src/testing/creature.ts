import { ProficiencyBonus } from "../abilities/index.js";
import { hitPoints } from "../defenses/index.js";
import { creature, type Creature, type CreatureInit } from "../creatures/index.js";
import { abilityScores } from "./ability-scores.js";

export function makeCreature(overrides: Partial<CreatureInit> = {}): Creature {
  return creature({
    id: "pc-1",
    name: "Valeros",
    abilities: abilityScores(),
    proficiencyBonus: new ProficiencyBonus(2),
    hitPoints: hitPoints(20),
    ...overrides,
  });
}
