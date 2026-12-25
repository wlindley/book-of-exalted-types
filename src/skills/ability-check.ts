import {
  ALL_ABILITIES,
  Ability,
  type AbilityScores,
  type ProficiencyBonus,
} from "../abilities/index.js";
import { d20Test, type D20Test } from "../d20-test/index.js";
import { defaultAbilityOf, isStandardSkill, skill, type Skill } from "./skill.js";
import { ProficiencyTier, type Skills } from "./skills.js";

const ABILITY_SET: ReadonlySet<string> = new Set(ALL_ABILITIES);

function assertAbility(value: Ability): void {
  if (!ABILITY_SET.has(value)) {
    throw new RangeError(`Unknown ability: ${String(value)}`);
  }
}

export class RawAbilityCheck {
  readonly kind = "ability" as const;
  readonly ability: Ability;

  constructor(ability: Ability) {
    assertAbility(ability);
    this.ability = ability;
    Object.freeze(this);
  }
}

export class SkillCheck {
  readonly kind = "skill" as const;
  readonly skill: Skill;
  readonly ability?: Ability;

  constructor(target: Skill, ability?: Ability) {
    this.skill = skill(target);
    if (ability !== undefined) {
      assertAbility(ability);
      this.ability = ability;
    }
    Object.freeze(this);
  }
}

export type AbilityCheck = RawAbilityCheck | SkillCheck;

export function abilityCheck(ability: Ability): RawAbilityCheck {
  return new RawAbilityCheck(ability);
}

export function skillCheck(target: Skill, ability?: Ability): SkillCheck {
  return new SkillCheck(target, ability);
}

export interface AbilityCheckContext {
  readonly kind: "ability-check";
  readonly ability: Ability;
  readonly skill?: Skill;
  readonly proficiencyTier: ProficiencyTier;
}

export interface AbilityCheckSubject {
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills: Skills;
}

function resolveAbility(check: AbilityCheck): Ability {
  if (check.kind === "ability") {
    return check.ability;
  }
  if (check.ability !== undefined) {
    return check.ability;
  }
  if (isStandardSkill(check.skill)) {
    return defaultAbilityOf(check.skill);
  }
  throw new RangeError(`No default ability registered for custom skill: ${check.skill}`);
}

export class AbilityCheckProfile implements AbilityCheckSubject {
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills: Skills;

  constructor(subject: AbilityCheckSubject) {
    this.abilities = subject.abilities;
    this.proficiencyBonus = subject.proficiencyBonus;
    this.skills = subject.skills;
    Object.freeze(this);
  }

  d20Test(check: AbilityCheck): D20Test<AbilityCheckContext> {
    const ability = resolveAbility(check);
    const tier =
      check.kind === "skill" ? this.skills.proficiency(check.skill) : ProficiencyTier.NONE;
    const context: AbilityCheckContext =
      check.kind === "skill"
        ? { kind: "ability-check", ability, skill: check.skill, proficiencyTier: tier }
        : { kind: "ability-check", ability, proficiencyTier: tier };
    let test = d20Test(context).plus(this.abilities.modifier(ability), ability);
    if (tier === ProficiencyTier.PROFICIENT) {
      test = test.plus(this.proficiencyBonus.value, "Proficiency");
    } else if (tier === ProficiencyTier.EXPERTISE) {
      test = test.plus(this.proficiencyBonus.doubled, "Expertise");
    }
    return test;
  }
}
