import {
  ProficiencyBonus,
  type Ability,
  type AbilityScoreLookup,
} from "../abilities/index.js";
import { d20Test, type D20Test } from "../d20-test/index.js";
import { savingThrows, type SavingThrows } from "./saving-throws.js";

const ZERO_PROFICIENCY_BONUS = new ProficiencyBonus(0);

export class AbilitySavingThrow {
  readonly kind = "ability" as const;
  readonly ability: Ability;

  constructor(ability: Ability) {
    this.ability = ability;
    Object.freeze(this);
  }
}

export type SavingThrow = AbilitySavingThrow;

export function savingThrow(ability: Ability): AbilitySavingThrow {
  return new AbilitySavingThrow(ability);
}

export interface AbilitySavingThrowContext {
  readonly kind: "saving-throw";
  readonly saveKind: "ability";
  readonly ability: Ability;
  readonly proficient: boolean;
}

export type SavingThrowContext = AbilitySavingThrowContext;

export interface SavingThrowSubject {
  readonly abilities?: AbilityScoreLookup;
  readonly proficiencyBonus?: ProficiencyBonus;
  readonly savingThrows?: SavingThrows;
}

export class SavingThrowProfile implements SavingThrowSubject {
  readonly abilities?: AbilityScoreLookup;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly savingThrows: SavingThrows;

  constructor(subject: SavingThrowSubject) {
    if (subject.abilities !== undefined) {
      this.abilities = subject.abilities;
    }
    this.proficiencyBonus = subject.proficiencyBonus ?? ZERO_PROFICIENCY_BONUS;
    this.savingThrows = subject.savingThrows ?? savingThrows();
    Object.freeze(this);
  }

  d20Test(save: SavingThrow): D20Test<SavingThrowContext> {
    const proficient = this.savingThrows.proficient(save.ability);
    const context: AbilitySavingThrowContext = Object.freeze({
      kind: "saving-throw",
      saveKind: "ability",
      ability: save.ability,
      proficient,
    });
    const abilityModifier = this.abilities?.modifier(save.ability);
    if (abilityModifier === undefined) {
      return d20Test(context).withForcedOutcome(false, `No ${save.ability} score`);
    }
    let test = d20Test(context).plus(abilityModifier, save.ability);
    if (proficient) {
      test = test.plus(this.proficiencyBonus.value, "Proficiency");
    }
    return test;
  }
}
