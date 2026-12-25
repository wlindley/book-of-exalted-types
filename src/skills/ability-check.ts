import { ALL_ABILITIES, type Ability } from "../abilities/index.js";
import { skill, type Skill } from "./skill.js";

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
