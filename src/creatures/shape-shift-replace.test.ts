import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { Condition, conditions } from "../conditions/index.js";
import { ZeroHpRule, hitPoints } from "../defenses/index.js";
import { Armor, Shield, equipmentProficiencies } from "../equipment/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { Creature, CreatureType, ShapeShiftRule, Size, creature, loadout, speed } from "./index.js";

function sampleFighter() {
  return creature({
    id: "pc-1", name: "Valeros", size: Size.MEDIUM, type: CreatureType.HUMANOID, tags: ["human"],
    abilities: abilityScores({ [Ability.STR]: 16, [Ability.DEX]: 12 }),
    proficiencyBonus: ProficiencyBonus.fromLevel(7),
    hitPoints: hitPoints(60, { current: 50, zeroHpRule: ZeroHpRule.DEATH_SAVES }),
    conditions: conditions().withImmunity(Condition.CHARMED), speed: speed(30),
    loadout: loadout({ armor: Armor.PLATE, shield: Shield.STANDARD, proficiencies: equipmentProficiencies().withShieldTraining() }),
  });
}

function sampleGiantApe() {
  return Creature.fromStatBlock({
    id: "ape-1", name: "Giant Ape", size: Size.HUGE, type: CreatureType.BEAST, tags: ["ape"],
    armorClass: 12, hitPoints: 157, speed: speed({ walk: 40, climb: 40 }),
    abilities: abilityScores({ [Ability.STR]: 23, [Ability.DEX]: 14, [Ability.INT]: 7 }),
    proficiencyBonus: ProficiencyBonus.fromCR(7), conditionImmunities: [Condition.FRIGHTENED],
  });
}

function sampleWolf() {
  return Creature.fromStatBlock({
    id: "wolf-1", name: "Wolf", size: Size.MEDIUM, type: CreatureType.BEAST,
    armorClass: 12, hitPoints: 11, abilities: abilityScores({ [Ability.DEX]: 15 }),
    proficiencyBonus: ProficiencyBonus.fromCR(0.25),
  });
}

describe("Creature shape-shifting (replace mode)", () => {
  it("replaces form statistics while retaining creature type and tags under Polymorph", () => {
    const shifted = sampleFighter().shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH);
    expect(shifted.isShapeShifted).toBe(true);
    expect(shifted.size).toBe(Size.HUGE);
    expect(shifted.type).toBe(CreatureType.HUMANOID);
    expect(shifted.tags).toEqual(["human"]);
    expect(shifted.abilities.strength).toBe(23);
    expect(shifted.abilities.intelligence).toBe(7);
    expect(shifted.armorClass).toBe(12);
    expect(shifted.activeForm?.formName).toBe("Giant Ape");
    expect(shifted.activeForm?.source).toBe("Polymorph");
    expect(shifted.activeForm?.endsAtZeroTemporaryHp).toBe(true);
  });

  it("grants form max Hit Points as Temporary Hit Points under Polymorph", () => {
    const shifted = sampleFighter().shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH);
    expect(shifted.hitPoints.current).toBe(50);
    expect(shifted.hitPoints.temporary).toBe(157);
  });

  it("suppresses form-immune conditions while shifted and restores them on revert", () => {
    const fighter = sampleFighter().withConditions(
      conditions().withCondition(Condition.POISONED, "Dart").withCondition(Condition.FRIGHTENED, "Dragon").withImmunity(Condition.CHARMED),
    );
    const shifted = fighter.shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH);
    expect(shifted.conditions.has(Condition.POISONED)).toBe(true);
    expect(shifted.conditions.has(Condition.FRIGHTENED)).toBe(false);
    expect(shifted.conditions.isImmuneTo(Condition.FRIGHTENED)).toBe(true);
    expect(shifted.conditions.isImmuneTo(Condition.CHARMED)).toBe(false);
    const reverted = shifted.revertForm();
    expect(reverted.conditions.has(Condition.FRIGHTENED)).toBe(true);
    expect(reverted.conditions.isImmuneTo(Condition.CHARMED)).toBe(true);
    expect(reverted.conditions.isImmuneTo(Condition.FRIGHTENED)).toBe(false);
  });

  it("reverts Polymorph restoring base stats, carrying live HP, and clearing form Temp HP", () => {
    const shifted = sampleFighter()
      .shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH)
      .withHitPoints(hitPoints(60, { current: 42, temporary: 80, zeroHpRule: ZeroHpRule.DEATH_SAVES }));
    const reverted = shifted.revertForm();
    expect(reverted.isShapeShifted).toBe(false);
    expect(reverted.abilities.strength).toBe(16);
    expect(reverted.armorClass).toBe(20);
    expect(reverted.hitPoints.current).toBe(42);
    expect(reverted.hitPoints.temporary).toBe(0);
  });

  it("replaces creature type and tags under True Polymorph without ending at zero Temp HP", () => {
    const shifted = sampleFighter().shapeShift(sampleGiantApe(), ShapeShiftRule.TRUE_POLYMORPH);
    expect(shifted.type).toBe(CreatureType.BEAST);
    expect(shifted.tags).toEqual(["ape"]);
    expect(shifted.activeForm?.endsAtZeroTemporaryHp).toBe(false);
  });

  it("keeps higher pre-existing Temp HP without clearing it on revert", () => {
    const shifted = sampleFighter()
      .withHitPoints(hitPoints(60, { current: 50, temporary: 200 }))
      .shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH);
    expect(shifted.hitPoints.temporary).toBe(200);
    expect(shifted.revertForm().hitPoints.temporary).toBe(200);
  });

  it("recomputes from baseForm when re-shifting an already shape-shifted creature", () => {
    const wolfForm = sampleFighter()
      .shapeShift(sampleGiantApe(), ShapeShiftRule.TRUE_POLYMORPH)
      .shapeShift(sampleWolf(), ShapeShiftRule.POLYMORPH);
    expect(wolfForm.type).toBe(CreatureType.HUMANOID);
    expect(wolfForm.revertForm().armorClass).toBe(20);
  });

  it("preserves clearTemporaryOnRevert when re-shifting keeps earlier spell Temp HP", () => {
    const wolfForm = sampleFighter()
      .shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH)
      .shapeShift(sampleWolf(), ShapeShiftRule.POLYMORPH);
    expect(wolfForm.hitPoints.temporary).toBe(157);
    expect(wolfForm.activeForm?.clearTemporaryOnRevert).toBe(true);
    expect(wolfForm.revertForm().hitPoints.temporary).toBe(0);
  });

  it("preserves activeForm across Creature builder updates", () => {
    const shifted = sampleFighter().shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH);
    expect(shifted.withName("Ape Valeros").activeForm).toBe(shifted.activeForm);
  });

  it("returns the same instance when calling revertForm on an unshifted creature", () => {
    const fighter = sampleFighter();
    expect(fighter.revertForm()).toBe(fighter);
  });

  it.each([
    ["default rule", new ShapeShiftRule()],
    ["keep choice", new ShapeShiftRule({ temporaryHp: 50, temporaryHpChoice: "keep" })],
    ["zero replacement", new ShapeShiftRule({ temporaryHp: 0, temporaryHpChoice: "replace" })],
  ])("leaves existing Temp HP unchanged for %s", (_label, rule) => {
    const base = sampleFighter().withHitPoints(hitPoints(60, { temporary: 20 }));
    expect(base.shapeShift(sampleGiantApe(), rule).hitPoints.temporary).toBe(20);
  });

  it("replaces existing Temp HP when temporaryHpChoice is replace", () => {
    const base = sampleFighter().withHitPoints(hitPoints(60, { temporary: 20 }));
    const replaced = base.shapeShift(
      sampleGiantApe(),
      new ShapeShiftRule({ temporaryHp: 10, temporaryHpChoice: "replace", clearTemporaryOnRevert: true }),
    );
    expect(replaced.hitPoints.temporary).toBe(10);
    expect(replaced.revertForm().hitPoints.temporary).toBe(0);
  });

  it("serializes activeForm without duplicating stale live combat state", () => {
    const json = JSON.parse(
      JSON.stringify(sampleFighter().shapeShift(sampleGiantApe(), ShapeShiftRule.POLYMORPH)),
    );
    expect(json.activeForm.formName).toBe("Giant Ape");
    expect("hitPoints" in json.activeForm.baseForm).toBe(false);
    expect("conditions" in json.activeForm.baseForm).toBe(false);
    expect("deathSaves" in json.activeForm.baseForm).toBe(false);
  });
});
