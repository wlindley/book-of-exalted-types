import { ALL_ABILITIES, AbilityScores } from "../abilities/index.js";
import type { FlatModifierSpec, ModifierSpec } from "../d20-test/index.js";
import { ALL_SAVES, SavingThrowProfile, savingThrow, type SavingThrows } from "../saving-throws/index.js";
import { AbilityCheckProfile, ProficiencyTier, STANDARD_SKILLS, skillCheck, type Skills } from "../skills/index.js";
import type { Creature } from "./creature.js";
import type { CreatureFormSnapshot } from "./shape-shift.js";

const TIER_RANK: Readonly<Record<ProficiencyTier, number>> = {
  [ProficiencyTier.NONE]: 0,
  [ProficiencyTier.HALF]: 1,
  [ProficiencyTier.PROFICIENT]: 2,
  [ProficiencyTier.EXPERTISE]: 3,
};

function flatModifierSum(modifiers: readonly ModifierSpec[]): number {
  let sum = 0;
  for (const mod of modifiers) sum += (mod as FlatModifierSpec).value;
  return sum;
}

export function mergeAbilities(
  base: AbilityScores,
  form: AbilityScores,
  retainMental: boolean,
): AbilityScores {
  if (!retainMental) return form;
  return new AbilityScores({
    strength: form.strength, dexterity: form.dexterity, constitution: form.constitution,
    intelligence: base.intelligence, wisdom: base.wisdom, charisma: base.charisma,
  });
}

export function mergeSkills(
  baseForm: CreatureFormSnapshot,
  form: Creature,
  mergedAbilities: AbilityScores,
): Skills {
  let merged = baseForm.skills;
  for (const custom of form.skills.customSkills) {
    if (merged.defaultAbility(custom.skill) === undefined) {
      merged = merged.withCustomSkill(custom.skill, custom.defaultAbility);
    }
  }
  for (const entry of form.skills.proficiencies) {
    if (TIER_RANK[entry.tier] > TIER_RANK[merged.proficiency(entry.skill)]) {
      merged = merged.withProficiency(entry.skill, entry.tier);
    }
  }
  const formProfile = new AbilityCheckProfile(form);
  const mergedProfile = new AbilityCheckProfile({
    abilities: mergedAbilities,
    proficiencyBonus: baseForm.proficiencyBonus,
    skills: merged,
  });
  const formSkills = [...STANDARD_SKILLS, ...form.skills.customSkills.map((entry) => entry.skill)];
  for (const targetSkill of formSkills) {
    const delta =
      flatModifierSum(formProfile.d20Test(skillCheck(targetSkill)).modifiers) -
      flatModifierSum(mergedProfile.d20Test(skillCheck(targetSkill)).modifiers);
    if (delta > 0) merged = merged.plus(targetSkill, delta, form.name);
  }
  return merged;
}

export function mergeSavingThrows(
  baseForm: CreatureFormSnapshot,
  form: Creature,
  mergedAbilities: AbilityScores,
): SavingThrows {
  let merged = form.savingThrows.allSavesProficient
    ? baseForm.savingThrows.withProficiency(ALL_SAVES)
    : baseForm.savingThrows.withProficiency(
        ALL_ABILITIES.filter(
          (ability) =>
            form.savingThrows.proficient(ability) && !baseForm.savingThrows.proficient(ability),
        ),
      );
  const formProfile = new SavingThrowProfile(form);
  const mergedProfile = new SavingThrowProfile({
    abilities: mergedAbilities,
    proficiencyBonus: baseForm.proficiencyBonus,
    savingThrows: merged,
  });
  for (const ability of ALL_ABILITIES) {
    const delta =
      flatModifierSum(formProfile.d20Test(savingThrow(ability)).modifiers) -
      flatModifierSum(mergedProfile.d20Test(savingThrow(ability)).modifiers);
    if (delta > 0) merged = merged.plus(ability, delta, form.name);
  }
  return merged;
}
