import type { AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { conditions, type ConditionSubject, type Conditions } from "../conditions/index.js";
import type { RestType, TimeDurationSpec, TurnPhase } from "../duration/index.js";
import {
  damageDefenses,
  type DamageDefenses,
  type HitPoints,
} from "../defenses/index.js";
import type { ArmorClassResult } from "../equipment/index.js";
import {
  deathSaves,
  savingThrows,
  type DeathSaves,
  type SavingThrowSubject,
  type SavingThrows,
} from "../saving-throws/index.js";
import { skills, type AbilityCheckSubject, type Skills } from "../skills/index.js";
import { activeEffects, type ActiveEffects } from "./active-effects.js";
import {
  advanceConcentrationTime,
  advanceConcentrationTurn,
  endOwnConcentration,
  finishConcentrationRest,
  normalizeConcentration,
  sameConcentration,
  type ActiveConcentration,
  type ActiveConcentrationInit,
} from "./concentration.js";
import { CreatureType, creatureType } from "./creature-type.js";
import type { Damageable } from "./damageable.js";
import { computeLoadoutArmorClass, loadout, type Loadout } from "./loadout.js";
import { senses, type Senses } from "./senses.js";
import type { ShapeShiftRule } from "./shape-shift-rule.js";
import {
  buildRevertedInit,
  buildShapeShiftedInit,
  normalizeActiveShapeShift,
  type ActiveShapeShift,
} from "./shape-shift.js";
import { Size } from "./size.js";
import { DEFAULT_WALK_SPEED, type EffectiveSpeed, type Speed } from "./speed.js";
import { buildStatBlockCreatureInit, type CreatureStatBlockInit } from "./stat-block.js";
import { assertNonEmptyString } from "../internal/validation.js";
import { normalizeTags } from "./validation.js";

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
  readonly effects?: ActiveEffects;
  readonly concentration?: ActiveConcentrationInit;
  readonly speed?: Speed;
  readonly senses?: Senses;
  readonly loadout?: Loadout;
  readonly activeForm?: ActiveShapeShift;
}

interface CreaturePatch extends Partial<Omit<CreatureInit, "concentration">> {
  readonly concentration?: ActiveConcentration | undefined;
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
  readonly effects: ActiveEffects;
  readonly concentration?: ActiveConcentration;
  readonly speed: Speed;
  readonly senses: Senses;
  readonly loadout: Loadout;
  readonly activeForm?: ActiveShapeShift;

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
    this.effects = init.effects ?? activeEffects();
    if (init.concentration !== undefined) {
      this.concentration = normalizeConcentration(init.concentration);
    }
    this.speed = init.speed ?? DEFAULT_WALK_SPEED;
    this.senses = init.senses ?? senses();
    this.loadout = init.loadout ?? loadout();
    if (init.activeForm !== undefined) {
      this.activeForm = normalizeActiveShapeShift(init.activeForm);
    }
    Object.freeze(this);
  }

  get armorClassBreakdown(): ArmorClassResult {
    return computeLoadoutArmorClass(
      this.loadout,
      this.abilities,
      this.effects.acBonuses,
      this.effects.acFormulas,
    );
  }

  get armorClass(): number {
    return this.armorClassBreakdown.total;
  }

  get armorSpeedPenalty(): number {
    return this.loadout.speedPenaltyFor(this.abilities);
  }

  get effectiveSpeed(): EffectiveSpeed {
    const adjustment = this.effects.speedAdjustment;
    return this.speed.effective({
      reduction: this.armorSpeedPenalty + this.conditions.speedReduction,
      flatDelta: adjustment.flatDelta,
      multiplier: adjustment.multiplier,
      zero: this.conditions.isSpeedZero || adjustment.zero,
    });
  }

  get isShapeShifted(): boolean {
    return this.activeForm !== undefined;
  }

  #with(patch: CreaturePatch): Creature {
    const concentration = "concentration" in patch ? patch.concentration : this.concentration;
    return new Creature({
      id: this.id,
      name: patch.name ?? this.name,
      size: patch.size ?? this.size,
      type: patch.type ?? this.type,
      tags: patch.tags ?? this.tags,
      abilities: patch.abilities ?? this.abilities,
      proficiencyBonus: patch.proficiencyBonus ?? this.proficiencyBonus,
      skills: patch.skills ?? this.skills,
      savingThrows: patch.savingThrows ?? this.savingThrows,
      hitPoints: patch.hitPoints ?? this.hitPoints,
      damageDefenses: patch.damageDefenses ?? this.damageDefenses,
      deathSaves: patch.deathSaves ?? this.deathSaves,
      conditions: patch.conditions ?? this.conditions,
      effects: patch.effects ?? this.effects,
      ...(concentration !== undefined ? { concentration } : {}),
      speed: patch.speed ?? this.speed,
      senses: patch.senses ?? this.senses,
      loadout: patch.loadout ?? this.loadout,
      ...(this.activeForm !== undefined ? { activeForm: this.activeForm } : {}),
    });
  }

  #withTimedUpdate(
    nextConditions: Conditions,
    nextEffects: ActiveEffects,
    nextConcentration: ActiveConcentration | undefined,
  ): Creature {
    return nextConditions === this.conditions &&
      nextEffects === this.effects &&
      nextConcentration === this.concentration
      ? this
      : this.#with({
          conditions: nextConditions,
          effects: nextEffects,
          concentration: nextConcentration,
        });
  }

  withName(name: string): Creature {
    const trimmed = assertNonEmptyString(name, "Creature name");
    return trimmed === this.name ? this : this.#with({ name: trimmed });
  }

  withSize(size: Size): Creature {
    return size === this.size ? this : this.#with({ size });
  }

  withType(type: CreatureType): Creature {
    const normalized = creatureType(type);
    return normalized === this.type ? this : this.#with({ type: normalized });
  }

  withTags(tags: string | readonly string[]): Creature {
    const normalized = normalizeTags(typeof tags === "string" ? [tags] : tags);
    const unchanged =
      normalized.length === this.tags.length &&
      normalized.every((tag, index) => tag === this.tags[index]);
    return unchanged ? this : this.#with({ tags: normalized });
  }

  withAbilities(abilities: AbilityScores): Creature {
    return abilities === this.abilities ? this : this.#with({ abilities });
  }

  withProficiencyBonus(proficiencyBonus: ProficiencyBonus): Creature {
    return proficiencyBonus === this.proficiencyBonus ? this : this.#with({ proficiencyBonus });
  }

  withSkills(nextSkills: Skills): Creature {
    return nextSkills === this.skills ? this : this.#with({ skills: nextSkills });
  }

  withSavingThrows(nextSaves: SavingThrows): Creature {
    return nextSaves === this.savingThrows ? this : this.#with({ savingThrows: nextSaves });
  }

  withHitPoints(nextHitPoints: HitPoints): Creature {
    return nextHitPoints === this.hitPoints ? this : this.#with({ hitPoints: nextHitPoints });
  }

  withDamageDefenses(nextDefenses: DamageDefenses): Creature {
    return nextDefenses === this.damageDefenses ? this : this.#with({ damageDefenses: nextDefenses });
  }

  withDeathSaves(nextDeathSaves: DeathSaves): Creature {
    return nextDeathSaves === this.deathSaves ? this : this.#with({ deathSaves: nextDeathSaves });
  }

  withConditions(nextConditions: Conditions): Creature {
    return nextConditions === this.conditions ? this : this.#with({ conditions: nextConditions });
  }

  withEffects(nextEffects: ActiveEffects): Creature {
    return nextEffects === this.effects ? this : this.#with({ effects: nextEffects });
  }

  withConcentration(init: ActiveConcentrationInit): Creature {
    const next = normalizeConcentration(init);
    return sameConcentration(this.concentration, next) ? this : this.#with({ concentration: next });
  }

  withoutConcentration(): Creature {
    return this.concentration === undefined ? this : this.#with({ concentration: undefined });
  }

  withSpeed(nextSpeed: Speed): Creature {
    return nextSpeed === this.speed ? this : this.#with({ speed: nextSpeed });
  }

  withSenses(nextSenses: Senses): Creature {
    return nextSenses === this.senses ? this : this.#with({ senses: nextSenses });
  }

  withLoadout(nextLoadout: Loadout): Creature {
    return nextLoadout === this.loadout ? this : this.#with({ loadout: nextLoadout });
  }

  advanceTime(spec: TimeDurationSpec): Creature {
    return this.#withTimedUpdate(
      this.conditions.advanceTime(spec),
      this.effects.advanceTime(spec),
      advanceConcentrationTime(this.concentration, spec),
    );
  }

  advanceTurn(actorId: string, phase: TurnPhase): Creature {
    return this.#withTimedUpdate(
      this.conditions.advanceTurn(actorId, phase),
      this.effects.advanceTurn(actorId, phase),
      advanceConcentrationTurn(this.concentration, actorId, phase),
    );
  }

  finishRest(rest: RestType): Creature {
    return this.#withTimedUpdate(
      this.conditions.finishRest(rest),
      this.effects.finishRest(rest),
      finishConcentrationRest(this.concentration, rest),
    );
  }

  endConcentration(casterId: string, effectId?: string): Creature {
    return this.#withTimedUpdate(
      this.conditions.endConcentration(casterId, effectId),
      this.effects.endConcentration(casterId, effectId),
      endOwnConcentration(this.concentration, this.id, casterId, effectId),
    );
  }

  shapeShift(form: Creature, rule: ShapeShiftRule): Creature {
    return new Creature(buildShapeShiftedInit(this, form, rule));
  }

  revertForm(): Creature {
    return this.activeForm === undefined
      ? this
      : new Creature(buildRevertedInit(this, this.activeForm));
  }

  static fromStatBlock(init: CreatureStatBlockInit): Creature {
    return new Creature(buildStatBlockCreatureInit(init));
  }
}

export function creature(init: CreatureInit): Creature {
  return new Creature(init);
}
