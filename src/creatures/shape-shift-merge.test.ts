import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import type { FlatModifierSpec, ModifierSpec } from "../d20-test/index.js";
import { ZeroHpRule, hitPoints } from "../defenses/index.js";
import { Armor } from "../equipment/index.js";
import { ALL_SAVES, DEATH_SAVE, SavingThrowProfile, savingThrow, savingThrows } from "../saving-throws/index.js";
import { AbilityCheckProfile, HalfProficiencyScope, ProficiencyTier, Skill, skill, skillCheck, skills } from "../skills/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  Creature, CreatureType, ShapeShiftEquipmentMode, ShapeShiftProficiencyMode, ShapeShiftRule,
  Size, TemporaryHpChoice, creature, loadout, type CreatureInit, type CreatureStatBlockInit,
} from "./index.js";

function flatTotal(modifiers: readonly ModifierSpec[]): number {
  return modifiers.reduce((sum, m) => sum + (m as FlatModifierSpec).value, 0);
}

function baseHero(overrides: Partial<CreatureInit> = {}): Creature {
  return creature({
    id: "pc-druid", name: "Lini", abilities: abilityScores(),
    proficiencyBonus: ProficiencyBonus.fromLevel(5), hitPoints: hitPoints(38, { zeroHpRule: ZeroHpRule.DEATH_SAVES }), ...overrides,
  });
}

function beastForm(overrides: Partial<CreatureStatBlockInit> = {}): Creature {
  return Creature.fromStatBlock({
    id: "beast-1", name: "Beast", size: Size.MEDIUM, type: CreatureType.BEAST,
    armorClass: 12, hitPoints: 11, abilities: abilityScores(),
    proficiencyBonus: ProficiencyBonus.fromCR(0.25), ...overrides,
  });
}

describe("Creature shape-shifting (merge mode)", () => {
  it("configures Wild Shape rule defaults via ShapeShiftRule.wildShape()", () => {
    const rule = ShapeShiftRule.wildShape();
    expect(rule.retainCreatureType).toBe(true);
    expect(rule.retainMentalAbilities).toBe(true);
    expect(rule.proficiencyMode).toBe(ShapeShiftProficiencyMode.MERGE_HIGHER);
    expect(rule.equipmentMode).toBe(ShapeShiftEquipmentMode.REPLACE);
    expect(rule.temporaryHp).toBe("none");
    expect(rule.temporaryHpChoice).toBe(TemporaryHpChoice.HIGHER);
    expect(rule.grantTemporaryHpOnReshift).toBe(true);
    expect(rule.clearTemporaryOnRevert).toBe(false);
    expect(rule.endsAtZeroTemporaryHp).toBe(false);
    expect(rule.source).toBe("Wild Shape");
  });
  it("preserves existing Temp HP under Wild Shape with REPLACE when temporaryHp is omitted", () => {
    const druid = baseHero({ hitPoints: hitPoints(38, { temporary: 12 }) });
    const shifted = druid.shapeShift(
      beastForm(),
      ShapeShiftRule.wildShape({ temporaryHpChoice: TemporaryHpChoice.REPLACE }),
    );
    expect(shifted.hitPoints.temporary).toBe(12);
  });
  it("retains mental abilities, creature type, and proficiency bonus while taking form physical abilities", () => {
    const druid = baseHero({
      size: Size.SMALL, type: CreatureType.HUMANOID, proficiencyBonus: ProficiencyBonus.fromLevel(5),
      abilities: abilityScores({ [Ability.STR]: 8, [Ability.DEX]: 12, [Ability.CON]: 14, [Ability.INT]: 14, [Ability.WIS]: 18, [Ability.CHA]: 10 }),
    });
    const wolf = beastForm({
      size: Size.MEDIUM, type: CreatureType.BEAST, proficiencyBonus: ProficiencyBonus.fromCR(0.25),
      abilities: abilityScores({ [Ability.STR]: 14, [Ability.DEX]: 15, [Ability.CON]: 12, [Ability.INT]: 3, [Ability.WIS]: 12, [Ability.CHA]: 6 }),
    });
    const shifted = druid.shapeShift(wolf, ShapeShiftRule.wildShape());
    expect(shifted.size).toBe(Size.MEDIUM);
    expect(shifted.type).toBe(CreatureType.HUMANOID);
    expect(shifted.abilities.strength).toBe(14);
    expect(shifted.abilities.dexterity).toBe(15);
    expect(shifted.abilities.constitution).toBe(12);
    expect(shifted.abilities.intelligence).toBe(14);
    expect(shifted.abilities.wisdom).toBe(18);
    expect(shifted.abilities.charisma).toBe(10);
    expect(shifted.proficiencyBonus.value).toBe(3);
  });
  it("merges higher skill proficiencies and preserves default half-proficiency", () => {
    const druid = baseHero({
      abilities: abilityScores({ [Ability.WIS]: 18 }), proficiencyBonus: ProficiencyBonus.fromLevel(5),
      skills: skills().withProficiency(Skill.NATURE, ProficiencyTier.EXPERTISE).withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT).withDefaultHalfProficiency(HalfProficiencyScope.SKILLS),
    });
    const wolf = beastForm({
      abilities: abilityScores({ [Ability.DEX]: 15, [Ability.WIS]: 12 }), proficiencyBonus: ProficiencyBonus.fromCR(0.25),
      skills: { [Skill.PERCEPTION]: 5, [Skill.STEALTH]: 4, [Skill.NATURE]: 3 },
    });
    const shifted = druid.shapeShift(wolf, ShapeShiftRule.wildShape());
    expect(shifted.skills.proficiency(Skill.NATURE)).toBe(ProficiencyTier.EXPERTISE);
    expect(shifted.skills.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.EXPERTISE);
    expect(shifted.skills.defaultHalfProficiency).toBe(HalfProficiencyScope.SKILLS);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(Skill.PERCEPTION)).modifiers)).toBe(10);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(Skill.STEALTH)).modifiers)).toBe(5);
    expect(shifted.skills.flatBonuses).toEqual([]);
  });
  it("grants Wild Shape Temp HP without clearing it on revert", () => {
    const shifted = baseHero().shapeShift(beastForm(), ShapeShiftRule.wildShape({ temporaryHp: 5 }));
    expect(shifted.hitPoints.temporary).toBe(5);
    expect(shifted.activeForm?.clearTemporaryOnRevert).toBe(false);
    expect(shifted.revertForm().hitPoints.temporary).toBe(5);
  });
  it("keeps higher existing Temp HP under Wild Shape", () => {
    const shifted = baseHero({ hitPoints: hitPoints(38, { temporary: 12 }) })
      .shapeShift(beastForm(), ShapeShiftRule.wildShape({ temporaryHp: 5 }));
    expect(shifted.hitPoints.temporary).toBe(12);
  });
  it("adds positive stat-block deltas for higher standard and custom skills without adding lower ones", () => {
    const tracking = skill("Tracking");
    const druid = baseHero({
      abilities: abilityScores({ [Ability.WIS]: 18 }), proficiencyBonus: ProficiencyBonus.fromLevel(5),
      skills: skills().withProficiency(Skill.ACROBATICS).withCustomSkill(tracking, Ability.INT),
    });
    const apex = beastForm({
      abilities: abilityScores({ [Ability.STR]: 20, [Ability.DEX]: 14, [Ability.WIS]: 12 }), proficiencyBonus: ProficiencyBonus.fromCR(9),
      skills: { [Skill.ATHLETICS]: 12, [Skill.ACROBATICS]: 3, [tracking]: { bonus: 9, defaultAbility: Ability.WIS }, [skill("Hunting")]: { bonus: 11, defaultAbility: Ability.WIS } },
    });
    const shifted = druid.shapeShift(apex, ShapeShiftRule.wildShape());
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(Skill.ATHLETICS)).modifiers)).toBe(12);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(tracking)).modifiers)).toBe(9);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(skill("Hunting"))).modifiers)).toBe(11);
    expect(shifted.skills.flatBonuses.map((entry) => entry.skill)).toEqual([Skill.ATHLETICS, tracking, skill("Hunting")]);
  });
  it("merges saving-throw proficiencies and positive stat-block deltas without adding lower saves", () => {
    const druid = baseHero({ abilities: abilityScores({ [Ability.WIS]: 18 }), proficiencyBonus: ProficiencyBonus.fromLevel(5), savingThrows: savingThrows().withProficiency([Ability.INT, Ability.WIS]) });
    const apex = beastForm({ abilities: abilityScores({ [Ability.CON]: 18, [Ability.WIS]: 12 }), proficiencyBonus: ProficiencyBonus.fromCR(9), savingThrows: { [Ability.CON]: 10, [Ability.WIS]: 5 } });
    const shifted = druid.shapeShift(apex, ShapeShiftRule.wildShape());
    expect(shifted.savingThrows.proficient(Ability.INT)).toBe(true);
    expect(shifted.savingThrows.proficient(Ability.WIS)).toBe(true);
    expect(shifted.savingThrows.proficient(Ability.CON)).toBe(true);
    expect(flatTotal(new SavingThrowProfile(shifted).d20Test(savingThrow(Ability.CON)).modifiers)).toBe(10);
    expect(shifted.savingThrows.flatBonuses.map((entry) => entry.scope)).toEqual([Ability.CON]);
  });
  it("merges allSavesProficient from target form including death saves", () => {
    const allSaveForm = beastForm().withSavingThrows(savingThrows().withProficiency(ALL_SAVES));
    const shifted = baseHero().shapeShift(allSaveForm, ShapeShiftRule.wildShape());
    expect(shifted.savingThrows.allSavesProficient).toBe(true);
    expect(shifted.savingThrows.proficient(DEATH_SAVE)).toBe(true);
  });
  it("preserves base allSavesProficient without duplicating individual ability proficiencies", () => {
    const allSaveBase = baseHero({ savingThrows: savingThrows().withProficiency(ALL_SAVES) });
    const shifted = allSaveBase.shapeShift(beastForm().withSavingThrows(savingThrows().withProficiency(Ability.STR)), ShapeShiftRule.wildShape());
    expect(shifted.savingThrows.allSavesProficient).toBe(true);
    expect(shifted.savingThrows.proficiencies).toEqual([]);
  });
  it("replaces worn equipment by default under Wild Shape", () => {
    const druid = baseHero({ loadout: loadout().withArmor(Armor.HIDE) });
    const wolf = beastForm();
    const shifted = druid.shapeShift(wolf, ShapeShiftRule.wildShape());
    expect(shifted.loadout).toBe(wolf.loadout);
    expect(shifted.loadout.armor).toBeUndefined();
  });
  it("keeps worn equipment when equipmentMode is KEEP", () => {
    const druid = baseHero({ loadout: loadout().withArmor(Armor.HIDE) });
    const kept = druid.shapeShift(beastForm(), ShapeShiftRule.wildShape({ equipmentMode: ShapeShiftEquipmentMode.KEEP }));
    expect(kept.loadout).toBe(druid.loadout);
  });
  it("restores proficiency bonus, skills, saving throws, and loadout on revertForm", () => {
    const druid = baseHero({ loadout: loadout().withArmor(Armor.HIDE) });
    const reverted = druid.shapeShift(beastForm(), ShapeShiftRule.wildShape()).revertForm();
    expect(reverted.proficiencyBonus).toBe(druid.proficiencyBonus);
    expect(reverted.skills).toBe(druid.skills);
    expect(reverted.savingThrows).toBe(druid.savingThrows);
    expect(reverted.loadout).toBe(druid.loadout);
  });
});
