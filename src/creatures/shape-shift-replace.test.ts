import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { Condition, conditions } from "../conditions/index.js";
import { ZeroHpRule, hitPoints } from "../defenses/index.js";
import { Armor } from "../equipment/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  Creature, CreatureType, ShapeShiftRule, Size, TemporaryHpChoice,
  creature, loadout, type ActiveShapeShift, type CreatureInit, type CreatureStatBlockInit,
} from "./index.js";

function baseHero(overrides: Partial<CreatureInit> = {}): Creature {
  return creature({
    id: "pc-1", name: "Valeros", abilities: abilityScores(),
    proficiencyBonus: new ProficiencyBonus(2), hitPoints: hitPoints(40), ...overrides,
  });
}

function beastForm(overrides: Partial<CreatureStatBlockInit> = {}): Creature {
  return Creature.fromStatBlock({
    id: "form-1", name: "Beast", size: Size.MEDIUM, type: CreatureType.BEAST,
    armorClass: 10, hitPoints: 10, abilities: abilityScores(),
    proficiencyBonus: ProficiencyBonus.fromCR(1), ...overrides,
  });
}

function activeFormFixture(overrides: Partial<ActiveShapeShift> = {}): ActiveShapeShift {
  const hero = baseHero();
  return {
    baseForm: {
      size: hero.size, type: hero.type, tags: hero.tags, abilities: hero.abilities,
      proficiencyBonus: hero.proficiencyBonus, skills: hero.skills, savingThrows: hero.savingThrows,
      damageDefenses: hero.damageDefenses, conditionImmunities: hero.conditions.immunities,
      speed: hero.speed, senses: hero.senses, loadout: hero.loadout,
    },
    formName: "Wolf",
    clearTemporaryOnRevert: true,
    endsAtZeroTemporaryHp: true,
    source: "Polymorph",
    ...overrides,
  };
}

describe("Creature shape-shifting (replace mode)", () => {
  it("replaces form stats while retaining creature type and tags under Polymorph", () => {
    const hero = baseHero({ size: Size.MEDIUM, type: CreatureType.HUMANOID, tags: ["human"], abilities: abilityScores({ [Ability.STR]: 16 }) });
    const ape = beastForm({ name: "Giant Ape", size: Size.HUGE, type: CreatureType.BEAST, tags: ["ape"], armorClass: 12, abilities: abilityScores({ [Ability.STR]: 23, [Ability.INT]: 7 }) });
    const shifted = hero.shapeShift(ape, ShapeShiftRule.POLYMORPH);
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
    const hero = baseHero({ hitPoints: hitPoints(60, { current: 50 }) });
    const shifted = hero.shapeShift(beastForm({ hitPoints: 157 }), ShapeShiftRule.POLYMORPH);
    expect(shifted.hitPoints.current).toBe(50);
    expect(shifted.hitPoints.temporary).toBe(157);
  });
  it("suppresses form-immune conditions while shifted and restores them on revert", () => {
    const hero = baseHero({ conditions: conditions().withCondition(Condition.POISONED).withCondition(Condition.FRIGHTENED).withImmunity(Condition.CHARMED) });
    const shifted = hero.shapeShift(beastForm({ conditionImmunities: [Condition.FRIGHTENED] }), ShapeShiftRule.POLYMORPH);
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
    const hero = baseHero({ abilities: abilityScores({ [Ability.STR]: 16 }), loadout: loadout().withArmor(Armor.PLATE) });
    const ape = beastForm({ abilities: abilityScores({ [Ability.STR]: 23 }), armorClass: 12, hitPoints: 157 });
    const reverted = hero.shapeShift(ape, ShapeShiftRule.POLYMORPH)
      .withHitPoints(hitPoints(40, { current: 32, temporary: 80, zeroHpRule: ZeroHpRule.DEATH_SAVES })).revertForm();
    expect(reverted.isShapeShifted).toBe(false);
    expect(reverted.abilities.strength).toBe(16);
    expect(reverted.armorClass).toBe(18);
    expect(reverted.hitPoints.current).toBe(32);
    expect(reverted.hitPoints.temporary).toBe(0);
  });
  it("replaces creature type and tags under True Polymorph without ending at zero Temp HP", () => {
    const hero = baseHero({ type: CreatureType.HUMANOID, tags: ["human"] });
    const shifted = hero.shapeShift(beastForm({ type: CreatureType.BEAST, tags: ["ape"] }), ShapeShiftRule.TRUE_POLYMORPH);
    expect(shifted.type).toBe(CreatureType.BEAST);
    expect(shifted.tags).toEqual(["ape"]);
    expect(shifted.activeForm?.endsAtZeroTemporaryHp).toBe(false);
  });

  it("keeps higher pre-existing Temp HP without clearing it on revert", () => {
    const hero = baseHero({ hitPoints: hitPoints(60, { temporary: 200 }) });
    const shifted = hero.shapeShift(beastForm({ hitPoints: 157 }), ShapeShiftRule.POLYMORPH);
    expect(shifted.hitPoints.temporary).toBe(200);
    expect(shifted.revertForm().hitPoints.temporary).toBe(200);
  });
  it("recomputes from baseForm when re-shifting an already shape-shifted creature", () => {
    const hero = baseHero({ type: CreatureType.HUMANOID, loadout: loadout().withArmor(Armor.PLATE) });
    const wolfForm = hero
      .shapeShift(beastForm({ type: CreatureType.DRAGON }), ShapeShiftRule.TRUE_POLYMORPH)
      .shapeShift(beastForm({ type: CreatureType.BEAST }), ShapeShiftRule.POLYMORPH);
    expect(wolfForm.type).toBe(CreatureType.HUMANOID);
    expect(wolfForm.revertForm().armorClass).toBe(18);
  });
  it("preserves clearTemporaryOnRevert when re-shifting keeps earlier spell Temp HP", () => {
    const wolfForm = baseHero()
      .shapeShift(beastForm({ hitPoints: 157 }), ShapeShiftRule.POLYMORPH)
      .shapeShift(beastForm({ hitPoints: 11 }), ShapeShiftRule.POLYMORPH);
    expect(wolfForm.hitPoints.temporary).toBe(157);
    expect(wolfForm.activeForm?.clearTemporaryOnRevert).toBe(true);
    expect(wolfForm.revertForm().hitPoints.temporary).toBe(0);
  });
  it("preserves activeForm across Creature builder updates", () => {
    const shifted = baseHero().shapeShift(beastForm({ name: "Giant Ape" }), ShapeShiftRule.POLYMORPH);
    expect(shifted.withName("Ape Valeros").activeForm).toEqual(shifted.activeForm);
  });
  it("returns the same instance when calling revertForm on an unshifted creature", () => {
    const hero = baseHero();
    expect(hero.revertForm()).toBe(hero);
  });
  it.each([
    ["default rule", new ShapeShiftRule()],
    ["keep choice", new ShapeShiftRule({ temporaryHp: 50, temporaryHpChoice: TemporaryHpChoice.KEEP })],
    ["zero with higher choice", new ShapeShiftRule({ temporaryHp: 0, temporaryHpChoice: TemporaryHpChoice.HIGHER })],
  ])("leaves existing Temp HP unchanged for %s", (_label, rule) => {
    const hero = baseHero({ hitPoints: hitPoints(60, { temporary: 20 }) });
    expect(hero.shapeShift(beastForm({ hitPoints: 50 }), rule).hitPoints.temporary).toBe(20);
  });
  it("replaces existing Temp HP including zero when temporaryHpChoice is REPLACE", () => {
    const hero = baseHero({ hitPoints: hitPoints(60, { temporary: 20 }) });
    const lowered = hero.shapeShift(beastForm(), new ShapeShiftRule({ temporaryHp: 10, temporaryHpChoice: TemporaryHpChoice.REPLACE, clearTemporaryOnRevert: true }));
    expect(lowered.hitPoints.temporary).toBe(10);
    expect(lowered.revertForm().hitPoints.temporary).toBe(0);
    const cleared = hero.shapeShift(beastForm(), new ShapeShiftRule({ temporaryHp: 0, temporaryHpChoice: TemporaryHpChoice.REPLACE }));
    expect(cleared.hitPoints.temporary).toBe(0);
  });
  it("freezes and normalizes caller-supplied activeForm in Creature constructor", () => {
    const active = activeFormFixture();
    const copy = baseHero({ activeForm: { ...active, formName: "  Wolf ", baseForm: { ...active.baseForm, tags: ["  Hero "] } } });
    expect(copy.activeForm?.formName).toBe("Wolf");
    expect(Object.isFrozen(copy.activeForm)).toBe(true);
    expect(Object.isFrozen(copy.activeForm?.baseForm)).toBe(true);
    expect(copy.activeForm?.baseForm.tags).toEqual(["hero"]);
  });
  it("deduplicates activeForm.baseForm.conditionImmunities in Creature constructor", () => {
    const active = activeFormFixture();
    const copy = baseHero({
      activeForm: {
        ...active,
        baseForm: {
          ...active.baseForm,
          conditionImmunities: [
            { condition: Condition.CHARMED, source: "Fey Ancestry" },
            { condition: Condition.CHARMED, source: "Fey Ancestry" },
          ],
        },
      },
    });
    expect(copy.activeForm?.baseForm.conditionImmunities).toEqual([
      { condition: Condition.CHARMED, source: "Fey Ancestry" },
    ]);
  });
  it("deeply freezes activeForm.baseForm.conditionImmunities in Creature constructor", () => {
    const active = activeFormFixture();
    const rawEntry = { condition: Condition.CHARMED, source: "Fey Ancestry" };
    const copy = baseHero({
      activeForm: {
        ...active,
        baseForm: { ...active.baseForm, conditionImmunities: [rawEntry] },
      },
    });
    const immunities = copy.activeForm?.baseForm.conditionImmunities;
    expect(Object.isFrozen(immunities)).toBe(true);
    expect(immunities?.[0]).toBeDefined();
    expect(immunities?.[0]).not.toBe(rawEntry);
    expect(Object.isFrozen(immunities?.[0])).toBe(true);
  });
  it("rejects empty activeForm.formName in Creature constructor", () => {
    const active = activeFormFixture({ formName: "   " });
    expect(() => baseHero({ activeForm: active })).toThrow(RangeError);
  });
  it("serializes activeForm without duplicating stale live combat state", () => {
    const json = JSON.parse(JSON.stringify(baseHero().shapeShift(beastForm({ name: "Giant Ape" }), ShapeShiftRule.POLYMORPH)));
    expect(json.activeForm.formName).toBe("Giant Ape");
    expect("hitPoints" in json.activeForm.baseForm).toBe(false);
    expect("conditions" in json.activeForm.baseForm).toBe(false);
    expect("deathSaves" in json.activeForm.baseForm).toBe(false);
  });
});
