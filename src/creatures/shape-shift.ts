import type { AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { Conditions, type ConditionImmunityEntry } from "../conditions/index.js";
import { HitPoints, type DamageDefenses } from "../defenses/index.js";
import type { SavingThrows } from "../saving-throws/index.js";
import type { Skills } from "../skills/index.js";
import type { Creature, CreatureInit } from "./creature.js";
import type { CreatureType } from "./creature-type.js";
import type { Loadout } from "./loadout.js";
import type { Senses } from "./senses.js";
import type { ShapeShiftRule } from "./shape-shift-rule.js";
import type { Size } from "./size.js";
import type { Speed } from "./speed.js";

export interface CreatureFormSnapshot {
  readonly size: Size;
  readonly type: CreatureType;
  readonly tags: readonly string[];
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills: Skills;
  readonly savingThrows: SavingThrows;
  readonly damageDefenses: DamageDefenses;
  readonly conditionImmunities: readonly ConditionImmunityEntry[];
  readonly speed: Speed;
  readonly senses: Senses;
  readonly loadout: Loadout;
}

export interface ActiveShapeShift {
  readonly baseForm: CreatureFormSnapshot;
  readonly formName: string;
  readonly clearTemporaryOnRevert: boolean;
  readonly endsAtZeroTemporaryHp: boolean;
  readonly source?: string;
}

function snapshotForm(target: Creature): CreatureFormSnapshot {
  return Object.freeze({
    size: target.size, type: target.type, tags: target.tags,
    abilities: target.abilities, proficiencyBonus: target.proficiencyBonus,
    skills: target.skills, savingThrows: target.savingThrows,
    damageDefenses: target.damageDefenses, conditionImmunities: target.conditions.immunities,
    speed: target.speed, senses: target.senses, loadout: target.loadout,
  });
}

function applyTemporaryHp(
  target: Creature,
  form: Creature,
  rule: ShapeShiftRule,
): { readonly hitPoints: HitPoints; readonly clearTemporaryOnRevert: boolean } {
  const current = target.hitPoints;
  const granted =
    rule.temporaryHp === "none" ? 0
      : rule.temporaryHp === "form-max" ? form.hitPoints.max : rule.temporaryHp;
  const take =
    granted > 0 &&
    (rule.temporaryHpChoice === "replace" ||
      (rule.temporaryHpChoice === "higher" && granted > current.temporary));
  if (!take) {
    return {
      hitPoints: current,
      clearTemporaryOnRevert: target.activeForm?.clearTemporaryOnRevert ?? false,
    };
  }
  const next = new HitPoints({
    baseMax: current.baseMax, maxReduction: current.maxReduction,
    current: current.current, temporary: granted, zeroHpRule: current.zeroHpRule,
  });
  return { hitPoints: next, clearTemporaryOnRevert: rule.clearTemporaryOnRevert };
}

function composeFormInit(
  target: Creature, form: CreatureFormSnapshot, hitPoints: HitPoints, activeForm?: ActiveShapeShift,
): CreatureInit {
  return {
    id: target.id, name: target.name, size: form.size, type: form.type, tags: form.tags,
    abilities: form.abilities, proficiencyBonus: form.proficiencyBonus,
    skills: form.skills, savingThrows: form.savingThrows, hitPoints,
    damageDefenses: form.damageDefenses, deathSaves: target.deathSaves,
    conditions: new Conditions({
      entries: target.conditions.entries,
      immunities: form.conditionImmunities,
      exhaustion: target.conditions.exhaustion,
    }),
    speed: form.speed, senses: form.senses, loadout: form.loadout,
    ...(activeForm !== undefined ? { activeForm } : {}),
  };
}

export function buildShapeShiftedInit(
  target: Creature, form: Creature, rule: ShapeShiftRule,
): CreatureInit {
  const baseForm = target.activeForm?.baseForm ?? snapshotForm(target);
  const { hitPoints, clearTemporaryOnRevert } = applyTemporaryHp(target, form, rule);
  const effectiveForm: CreatureFormSnapshot = {
    ...snapshotForm(form),
    type: rule.retainCreatureType ? baseForm.type : form.type,
    tags: rule.retainCreatureType ? baseForm.tags : form.tags,
  };
  const activeForm: ActiveShapeShift = Object.freeze({
    baseForm, formName: form.name, clearTemporaryOnRevert,
    endsAtZeroTemporaryHp: rule.endsAtZeroTemporaryHp,
    ...(rule.source !== undefined ? { source: rule.source } : {}),
  });
  return composeFormInit(target, effectiveForm, hitPoints, activeForm);
}

export function buildRevertedInit(target: Creature, activeForm: ActiveShapeShift): CreatureInit {
  const hitPoints = activeForm.clearTemporaryOnRevert
    ? target.hitPoints.clearTemporary()
    : target.hitPoints;
  return composeFormInit(target, activeForm.baseForm, hitPoints);
}
