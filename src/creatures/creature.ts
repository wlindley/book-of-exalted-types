import type { AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { conditions, type ConditionSubject, type Conditions } from "../conditions/index.js";
import {
  damageDefenses,
  type DamageDefenses,
  type HitPoints,
} from "../defenses/index.js";
import { calculateArmorClass } from "../equipment/index.js";
import {
  deathSaves,
  savingThrows,
  type DeathSaves,
  type SavingThrowSubject,
  type SavingThrows,
} from "../saving-throws/index.js";
import { skills, type AbilityCheckSubject, type Skills } from "../skills/index.js";
import { CreatureType, creatureType } from "./creature-type.js";
import type { Damageable } from "./damageable.js";
import { senses, type Senses } from "./senses.js";
import { Size } from "./size.js";
import { DEFAULT_WALK_SPEED, type EffectiveSpeed, type Speed } from "./speed.js";
import { assertNonEmptyString, normalizeTags } from "./validation.js";

export interface CreatureInit {
  readonly id: string;
  readonly name: string;
  readonly size?: Size;
  readonly type?: CreatureType;
  readonly tags?: readonly string[];
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills?: Skills;
  readonly savingThrows?: SavingThrows;
  readonly hitPoints: HitPoints;
  readonly damageDefenses?: DamageDefenses;
  readonly deathSaves?: DeathSaves;
  readonly conditions?: Conditions;
  readonly speed?: Speed;
  readonly senses?: Senses;
}

export class Creature
  implements Damageable, AbilityCheckSubject, SavingThrowSubject, ConditionSubject
{
  readonly id: string;
  readonly name: string;
  readonly size: Size;
  readonly type: CreatureType;
  readonly tags: readonly string[];
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills: Skills;
  readonly savingThrows: SavingThrows;
  readonly hitPoints: HitPoints;
  readonly damageDefenses: DamageDefenses;
  readonly deathSaves: DeathSaves;
  readonly conditions: Conditions;
  readonly speed: Speed;
  readonly senses: Senses;

  constructor(init: CreatureInit) {
    this.id = assertNonEmptyString(init.id, "Creature id");
    this.name = assertNonEmptyString(init.name, "Creature name");
    this.size = init.size ?? Size.MEDIUM;
    this.type = init.type !== undefined ? creatureType(init.type) : CreatureType.HUMANOID;
    this.tags = normalizeTags(init.tags);
    this.abilities = init.abilities;
    this.proficiencyBonus = init.proficiencyBonus;
    this.skills = init.skills ?? skills();
    this.savingThrows = init.savingThrows ?? savingThrows();
    this.hitPoints = init.hitPoints;
    this.damageDefenses = init.damageDefenses ?? damageDefenses();
    this.deathSaves = init.deathSaves ?? deathSaves();
    this.conditions = init.conditions ?? conditions();
    this.speed = init.speed ?? DEFAULT_WALK_SPEED;
    this.senses = init.senses ?? senses();
    Object.freeze(this);
  }

  get armorClass(): number {
    return calculateArmorClass({ abilities: this.abilities }).total;
  }

  get effectiveSpeed(): EffectiveSpeed {
    return this.speed.effective({
      reduction: this.conditions.speedReduction,
      zero: this.conditions.isSpeedZero,
    });
  }
}

export function creature(init: CreatureInit): Creature {
  return new Creature(init);
}
