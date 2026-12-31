import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import type { FlatModifierSpec, ModifierSpec } from "../d20-test/index.js";
import { ZeroHpRule, hitPoints } from "../defenses/index.js";
import { Armor } from "../equipment/index.js";
import { ALL_SAVES, DEATH_SAVE, SavingThrowProfile, savingThrow, savingThrows } from "../saving-throws/index.js";
import { AbilityCheckProfile, HalfProficiencyScope, ProficiencyTier, Skill, skill, skillCheck, skills } from "../skills/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { Creature, CreatureType, ShapeShiftRule, Size, creature, loadout, speed } from "./index.js";

function flatTotal(modifiers: readonly ModifierSpec[]): number {
  return modifiers.reduce((sum, m) => sum + (m as FlatModifierSpec).value, 0);
}

function sampleDruid() {
  return creature({
    id: "pc-druid", name: "Lini", size: Size.SMALL, type: CreatureType.HUMANOID, tags: ["gnome"],
    abilities: abilityScores({ [Ability.STR]: 8, [Ability.DEX]: 12, [Ability.CON]: 14, [Ability.INT]: 14, [Ability.WIS]: 18, [Ability.CHA]: 10 }),
    proficiencyBonus: ProficiencyBonus.fromLevel(5),
    skills: skills()
      .withProficiency(Skill.NATURE, ProficiencyTier.EXPERTISE)
      .withProficiency(Skill.STEALTH, ProficiencyTier.PROFICIENT)
      .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS),
    savingThrows: savingThrows().withProficiency([Ability.INT, Ability.WIS]),
    hitPoints: hitPoints(38, { zeroHpRule: ZeroHpRule.DEATH_SAVES }),
    speed: speed(25), loadout: loadout({ armor: Armor.HIDE }),
  });
}

function sampleWolf() {
  return Creature.fromStatBlock({
    id: "wolf-1", name: "Wolf", size: Size.MEDIUM, type: CreatureType.BEAST,
    armorClass: 12, hitPoints: 11, speed: speed(40),
    abilities: abilityScores({ [Ability.STR]: 14, [Ability.DEX]: 15, [Ability.CON]: 12, [Ability.INT]: 3, [Ability.WIS]: 12, [Ability.CHA]: 6 }),
    proficiencyBonus: ProficiencyBonus.fromCR(0.25),
    skills: { [Skill.PERCEPTION]: 5, [Skill.STEALTH]: 4, [Skill.NATURE]: 3 },
  });
}

describe("Creature shape-shifting (merge mode)", () => {
  it("configures Wild Shape rule defaults via ShapeShiftRule.wildShape()", () => {
    const rule = ShapeShiftRule.wildShape();
    expect(rule.retainCreatureType).toBe(true);
    expect(rule.retainMentalAbilities).toBe(true);
    expect(rule.proficiencyMode).toBe("merge-higher");
    expect(rule.equipmentMode).toBe("replace");
    expect(rule.temporaryHp).toBe(0);
    expect(rule.temporaryHpChoice).toBe("higher");
    expect(rule.clearTemporaryOnRevert).toBe(false);
    expect(rule.endsAtZeroTemporaryHp).toBe(false);
    expect(rule.source).toBe("Wild Shape");
  });

  it("retains mental abilities, creature type, and proficiency bonus while taking form physical abilities", () => {
    const shifted = sampleDruid().shapeShift(sampleWolf(), ShapeShiftRule.wildShape({ temporaryHp: 5 }));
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
    const shifted = sampleDruid().shapeShift(sampleWolf(), ShapeShiftRule.wildShape());
    expect(shifted.skills.proficiency(Skill.NATURE)).toBe(ProficiencyTier.EXPERTISE);
    expect(shifted.skills.proficiency(Skill.PERCEPTION)).toBe(ProficiencyTier.EXPERTISE);
    expect(shifted.skills.defaultHalfProficiency).toBe(HalfProficiencyScope.SKILLS);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(Skill.PERCEPTION)).modifiers)).toBe(10);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(Skill.STEALTH)).modifiers)).toBe(5);
    expect(shifted.skills.flatBonuses).toEqual([]);
  });

  it("grants Wild Shape Temp HP without clearing on revert and keeps higher existing Temp HP", () => {
    const shifted = sampleDruid().shapeShift(sampleWolf(), ShapeShiftRule.wildShape({ temporaryHp: 5 }));
    expect(shifted.hitPoints.temporary).toBe(5);
    expect(shifted.activeForm?.clearTemporaryOnRevert).toBe(false);
    expect(shifted.revertForm().hitPoints.temporary).toBe(5);
    const higherExisting = sampleDruid()
      .withHitPoints(hitPoints(38, { temporary: 12 }))
      .shapeShift(sampleWolf(), ShapeShiftRule.wildShape({ temporaryHp: 5 }));
    expect(higherExisting.hitPoints.temporary).toBe(12);
  });

  it("adds positive stat-block deltas for higher standard and custom skills without adding lower ones", () => {
    const tracking = skill("Tracking");
    const druid = sampleDruid().withSkills(sampleDruid().skills.withCustomSkill(tracking, Ability.INT));
    const apex = Creature.fromStatBlock({
      id: "apex-1", name: "Apex Beast", size: Size.LARGE, type: CreatureType.BEAST,
      armorClass: 14, hitPoints: 60, speed: speed(50),
      abilities: abilityScores({ [Ability.STR]: 20, [Ability.DEX]: 14, [Ability.CON]: 18, [Ability.WIS]: 12 }),
      proficiencyBonus: ProficiencyBonus.fromCR(9),
      skills: {
        [Skill.ATHLETICS]: 12,
        [Skill.ACROBATICS]: 3,
        [tracking]: { bonus: 9, defaultAbility: Ability.WIS },
        [skill("Hunting")]: { bonus: 11, defaultAbility: Ability.WIS },
      },
    });
    const shifted = druid.shapeShift(apex, ShapeShiftRule.wildShape());
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(Skill.ATHLETICS)).modifiers)).toBe(12);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(tracking)).modifiers)).toBe(9);
    expect(flatTotal(new AbilityCheckProfile(shifted).d20Test(skillCheck(skill("Hunting"))).modifiers)).toBe(11);
    expect(shifted.skills.flatBonuses.map((entry) => entry.skill)).toEqual([Skill.ATHLETICS, tracking, skill("Hunting")]);
  });

  it("merges saving-throw proficiencies and positive stat-block deltas without adding lower saves", () => {
    const apex = Creature.fromStatBlock({
      id: "apex-1", name: "Apex Beast", size: Size.LARGE, type: CreatureType.BEAST,
      armorClass: 14, hitPoints: 60,
      abilities: abilityScores({ [Ability.CON]: 18, [Ability.WIS]: 12 }),
      proficiencyBonus: ProficiencyBonus.fromCR(9),
      savingThrows: { [Ability.CON]: 10, [Ability.WIS]: 5 },
    });
    const shifted = sampleDruid().shapeShift(apex, ShapeShiftRule.wildShape());
    expect(shifted.savingThrows.proficient(Ability.WIS)).toBe(true);
    expect(shifted.savingThrows.proficient(Ability.CON)).toBe(true);
    expect(flatTotal(new SavingThrowProfile(shifted).d20Test(savingThrow(Ability.CON)).modifiers)).toBe(10);
    expect(shifted.savingThrows.flatBonuses.map((entry) => entry.scope)).toEqual([Ability.CON]);
  });

  it("merges allSavesProficient cleanly from either target form or base form", () => {
    const allSaveForm = sampleWolf().withSavingThrows(savingThrows().withProficiency(ALL_SAVES));
    const fromForm = sampleDruid().shapeShift(allSaveForm, ShapeShiftRule.wildShape());
    expect(fromForm.savingThrows.allSavesProficient).toBe(true);
    expect(fromForm.savingThrows.proficient(DEATH_SAVE)).toBe(true);
    const allSaveBase = sampleDruid().withSavingThrows(savingThrows().withProficiency(ALL_SAVES));
    const fromBase = allSaveBase.shapeShift(
      sampleWolf().withSavingThrows(savingThrows().withProficiency(Ability.STR)),
      ShapeShiftRule.wildShape(),
    );
    expect(fromBase.savingThrows.allSavesProficient).toBe(true);
    expect(fromBase.savingThrows.proficiencies).toEqual([]);
  });

  it("keeps worn equipment when equipmentMode is keep and replaces it by default", () => {
    const druid = sampleDruid();
    expect(druid.shapeShift(sampleWolf(), ShapeShiftRule.wildShape()).loadout).not.toBe(druid.loadout);
    const kept = druid.shapeShift(sampleWolf(), ShapeShiftRule.wildShape({ equipmentMode: "keep" }));
    expect(kept.loadout).toBe(druid.loadout);
  });

  it("restores proficiency bonus, skills, saving throws, and loadout on revertForm", () => {
    const druid = sampleDruid();
    const reverted = druid.shapeShift(sampleWolf(), ShapeShiftRule.wildShape()).revertForm();
    expect(reverted.proficiencyBonus).toBe(druid.proficiencyBonus);
    expect(reverted.skills).toBe(druid.skills);
    expect(reverted.savingThrows).toBe(druid.savingThrows);
    expect(reverted.loadout).toBe(druid.loadout);
  });
});
