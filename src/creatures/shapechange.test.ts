import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { Condition, conditions } from "../conditions/index.js";
import { ZeroHpRule, hitPoints } from "../defenses/index.js";
import { savingThrows } from "../saving-throws/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  Creature, CreatureType, ShapeShiftEquipmentMode, ShapeShiftProficiencyMode,
  ShapeShiftRule, Size, TemporaryHpChoice, creature, type CreatureInit, type CreatureStatBlockInit,
} from "./index.js";

function baseHero(overrides: Partial<CreatureInit> = {}): Creature {
  return creature({
    id: "pc-mage", name: "Ezren", abilities: abilityScores(),
    proficiencyBonus: ProficiencyBonus.fromLevel(17),
    hitPoints: hitPoints(90, { zeroHpRule: ZeroHpRule.DEATH_SAVES }), ...overrides,
  });
}

function monsterForm(overrides: Partial<CreatureStatBlockInit> = {}): Creature {
  return Creature.fromStatBlock({
    id: "form-1", name: "Form", size: Size.MEDIUM, type: CreatureType.BEAST,
    armorClass: 12, hitPoints: 10, abilities: abilityScores(),
    proficiencyBonus: ProficiencyBonus.fromCR(1), ...overrides,
  });
}

describe("ShapeShiftRule.SHAPECHANGE", () => {
  it("configures SHAPECHANGE preset defaults for SRD 5.2.1", () => {
    expect(ShapeShiftRule.SHAPECHANGE.retainCreatureType).toBe(true);
    expect(ShapeShiftRule.SHAPECHANGE.retainMentalAbilities).toBe(true);
    expect(ShapeShiftRule.SHAPECHANGE.proficiencyMode).toBe(ShapeShiftProficiencyMode.MERGE_HIGHER);
    expect(ShapeShiftRule.SHAPECHANGE.equipmentMode).toBe(ShapeShiftEquipmentMode.REPLACE);
    expect(ShapeShiftRule.SHAPECHANGE.temporaryHp).toBe("form-max");
    expect(ShapeShiftRule.SHAPECHANGE.temporaryHpChoice).toBe(TemporaryHpChoice.HIGHER);
    expect(ShapeShiftRule.SHAPECHANGE.grantTemporaryHpOnReshift).toBe(false);
    expect(ShapeShiftRule.SHAPECHANGE.clearTemporaryOnRevert).toBe(true);
    expect(ShapeShiftRule.SHAPECHANGE.endsAtZeroTemporaryHp).toBe(false);
    expect(ShapeShiftRule.SHAPECHANGE.source).toBe("Shapechange");
  });

  it("retains base mental abilities and merges saving-throw proficiencies", () => {
    const mage = baseHero({
      abilities: abilityScores({ [Ability.STR]: 8, [Ability.INT]: 20, [Ability.CHA]: 12 }),
      savingThrows: savingThrows().withProficiency([Ability.INT, Ability.WIS]),
    });
    const dragon = monsterForm({
      abilities: abilityScores({ [Ability.STR]: 20, [Ability.CON]: 18, [Ability.INT]: 14, [Ability.CHA]: 16 }),
      proficiencyBonus: ProficiencyBonus.fromCR(8), savingThrows: { [Ability.CON]: 7 },
    });
    const shifted = mage.shapeShift(dragon, ShapeShiftRule.SHAPECHANGE);
    expect(shifted.abilities.strength).toBe(20);
    expect(shifted.abilities.intelligence).toBe(20);
    expect(shifted.abilities.charisma).toBe(12);
    expect(shifted.savingThrows.proficient(Ability.INT)).toBe(true);
    expect(shifted.savingThrows.proficient(Ability.WIS)).toBe(true);
    expect(shifted.savingThrows.proficient(Ability.CON)).toBe(true);
  });

  it("preserves remaining Temp HP and clearTemporaryOnRevert across form switches", () => {
    const first = baseHero().shapeShift(monsterForm({ name: "Young Dragon", hitPoints: 120 }), ShapeShiftRule.SHAPECHANGE);
    expect(first.hitPoints.temporary).toBe(120);
    const damaged = first.withHitPoints(hitPoints(90, { current: 90, temporary: 45, zeroHpRule: ZeroHpRule.DEATH_SAVES }));
    const second = damaged.shapeShift(monsterForm({ name: "Wolf", hitPoints: 11 }), ShapeShiftRule.SHAPECHANGE);
    expect(second.hitPoints.temporary).toBe(45);
    expect(second.activeForm?.clearTemporaryOnRevert).toBe(true);
    expect(second.activeForm?.formName).toBe("Wolf");
  });

  it("carries active conditions across form switches and clears Temp HP on revert", () => {
    const switched = baseHero()
      .shapeShift(monsterForm({ hitPoints: 120 }), ShapeShiftRule.SHAPECHANGE)
      .withConditions(conditions().withCondition(Condition.POISONED))
      .shapeShift(monsterForm({ hitPoints: 11 }), ShapeShiftRule.SHAPECHANGE);
    expect(switched.conditions.has(Condition.POISONED)).toBe(true);
    const reverted = switched.revertForm();
    expect(reverted.hitPoints.temporary).toBe(0);
    expect(reverted.conditions.has(Condition.POISONED)).toBe(true);
  });

  it("grants Shapechange Temp HP when shifting from a different shape-shift source", () => {
    const shifted = baseHero()
      .shapeShift(monsterForm({ name: "Wolf", hitPoints: 11 }), ShapeShiftRule.wildShape({ temporaryHp: 5 }))
      .shapeShift(monsterForm({ name: "Young Dragon", hitPoints: 120 }), ShapeShiftRule.SHAPECHANGE);
    expect(shifted.hitPoints.temporary).toBe(120);
    expect(shifted.activeForm?.clearTemporaryOnRevert).toBe(true);
  });
});
