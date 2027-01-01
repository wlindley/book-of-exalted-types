import { Ability, type AbilityScores, type ProficiencyBonus } from "../abilities/index.js";
import { conditions, type Condition, type Conditions } from "../conditions/index.js";
import { HitPoints, ZeroHpRule, hitPoints, type DamageDefenses } from "../defenses/index.js";
import {
  equipmentProficiencies,
  type Armor,
  type ArmorClassBonus,
  type ArmorClassFormula,
  type EquipmentProficiencies,
  type Shield,
  type Tool,
  type Weapon,
} from "../equipment/index.js";
import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import { SavingThrows, type StatBlockSavingThrowsMap } from "../saving-throws/index.js";
import { Skills, type StatBlockSkillsMap } from "../skills/index.js";
import type { CreatureInit } from "./creature.js";
import type { CreatureType } from "./creature-type.js";
import { loadout, type Loadout } from "./loadout.js";
import type { Senses } from "./senses.js";
import type { Size } from "./size.js";
import type { Speed } from "./speed.js";

export interface CreatureStatBlockInit {
  readonly id: string;
  readonly name: string;
  readonly size: Size;
  readonly type: CreatureType;
  readonly tags?: readonly string[];
  readonly armorClass: number;
  readonly armorClassSource?: string;
  readonly hitPoints: number | HitPoints;
  readonly speed?: Speed;
  readonly senses?: Senses;
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills?: StatBlockSkillsMap;
  readonly savingThrows?: StatBlockSavingThrowsMap;
  readonly damageDefenses?: DamageDefenses;
  readonly conditions?: Conditions;
  readonly conditionImmunities?: readonly Condition[];
  readonly armor?: Armor;
  readonly shield?: Shield;
  readonly weapons?: readonly Weapon[];
  readonly tools?: readonly Tool[];
  readonly proficiencies?: EquipmentProficiencies;
  readonly armorClassFormulas?: readonly ArmorClassFormula[];
  readonly armorClassBonuses?: readonly ArmorClassBonus[];
  readonly source?: string;
}

function grantGearProficiencies(init: CreatureStatBlockInit): EquipmentProficiencies {
  let profs = init.proficiencies ?? equipmentProficiencies();
  if (init.armor !== undefined) profs = profs.withArmorTraining(init.armor.category);
  if (init.shield !== undefined) profs = profs.withShieldTraining();
  if (init.weapons !== undefined) profs = profs.withWeapon(init.weapons);
  if (init.tools !== undefined) profs = profs.withTool(init.tools);
  return profs;
}

function reconcileStatBlockAc(baseLoadout: Loadout, init: CreatureStatBlockInit): Loadout {
  const breakdown = baseLoadout.armorClassBreakdown(init.abilities);
  const diff = init.armorClass - breakdown.total;
  if (diff === 0) return baseLoadout;
  if (diff > 0 && init.armor === undefined && baseLoadout.armorClassFormulas.length === 0) {
    const dexMod = init.abilities.modifier(Ability.DEX);
    const base = init.armorClass - breakdown.shieldBonus - breakdown.flatBonus - dexMod;
    return baseLoadout.withArmorClassFormula({
      label: init.armorClassSource ?? "Natural Armor",
      base,
      abilities: [Ability.DEX],
      requiresUnarmored: true,
      allowsShield: true,
    });
  }
  return baseLoadout.plusArmorClass(diff, init.armorClassSource ?? init.source ?? "Stat Block");
}

function buildStatBlockLoadout(init: CreatureStatBlockInit): Loadout {
  assertSafeIntegerAtLeast(init.armorClass, 0, "armorClass");
  let baseLoadout = loadout().withProficiencies(grantGearProficiencies(init));
  if (init.armor !== undefined) baseLoadout = baseLoadout.withArmor(init.armor);
  if (init.shield !== undefined) baseLoadout = baseLoadout.withShield(init.shield);
  if (init.weapons !== undefined) baseLoadout = baseLoadout.withWeapon(init.weapons);
  if (init.tools !== undefined) baseLoadout = baseLoadout.withTool(init.tools);
  for (const formula of init.armorClassFormulas ?? []) {
    baseLoadout = baseLoadout.withArmorClassFormula(formula);
  }
  for (const bonus of init.armorClassBonuses ?? []) {
    baseLoadout = baseLoadout.plusArmorClass(bonus.value, bonus.source);
  }
  return reconcileStatBlockAc(baseLoadout, init);
}

function resolveStatBlockSkills(
  init: CreatureStatBlockInit,
  sourceField: { readonly source?: string },
): Skills | undefined {
  if (init.skills === undefined) return undefined;
  return Skills.fromStatBlock({
    abilities: init.abilities,
    proficiencyBonus: init.proficiencyBonus,
    skills: init.skills,
    ...sourceField,
  });
}

function resolveStatBlockSaves(
  init: CreatureStatBlockInit,
  sourceField: { readonly source?: string },
): SavingThrows | undefined {
  if (init.savingThrows === undefined) return undefined;
  return SavingThrows.fromStatBlock({
    abilities: init.abilities,
    proficiencyBonus: init.proficiencyBonus,
    savingThrows: init.savingThrows,
    ...sourceField,
  });
}

function resolveStatBlockConditions(init: CreatureStatBlockInit): Conditions {
  const base = init.conditions ?? conditions();
  return init.conditionImmunities !== undefined
    ? base.withImmunity(init.conditionImmunities, init.source)
    : base;
}

export function buildStatBlockCreatureInit(init: CreatureStatBlockInit): CreatureInit {
  const hp =
    init.hitPoints instanceof HitPoints
      ? init.hitPoints
      : hitPoints(init.hitPoints, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
  const sourceField = init.source !== undefined ? { source: init.source } : {};
  const parsedSkills = resolveStatBlockSkills(init, sourceField);
  const parsedSaves = resolveStatBlockSaves(init, sourceField);
  return {
    id: init.id, name: init.name, size: init.size, type: init.type,
    ...(init.tags !== undefined ? { tags: init.tags } : {}),
    abilities: init.abilities, proficiencyBonus: init.proficiencyBonus,
    ...(parsedSkills !== undefined ? { skills: parsedSkills } : {}),
    ...(parsedSaves !== undefined ? { savingThrows: parsedSaves } : {}),
    hitPoints: hp,
    ...(init.damageDefenses !== undefined ? { damageDefenses: init.damageDefenses } : {}),
    conditions: resolveStatBlockConditions(init),
    ...(init.speed !== undefined ? { speed: init.speed } : {}),
    ...(init.senses !== undefined ? { senses: init.senses } : {}),
    loadout: buildStatBlockLoadout(init),
  };
}
