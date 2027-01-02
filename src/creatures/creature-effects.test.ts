import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { Condition, conditions } from "../conditions/index.js";
import {
  ConcentrationDuration,
  RestDuration,
  RestExpiry,
  RestType,
  TimeDuration,
  TurnDuration,
  TurnPhase,
} from "../duration/index.js";
import { Armor, ArmorCategory, Shield, equipmentProficiencies } from "../equipment/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { makeCreature } from "../testing/creature.js";
import {
  ShapeShiftRule,
  acBonus,
  activeEffects,
  flatSpeedModifier,
  loadout,
  multiplySpeedModifier,
  speed,
  zeroSpeedModifier,
} from "./index.js";

describe("Creature active effects", () => {
  it("defaults effects to empty ActiveEffects", () => {
    expect(makeCreature().effects).toEqual(activeEffects());
  });

  it("applies active AC bonus effects in armorClassBreakdown and armorClass", () => {
    const hero = makeCreature({
      abilities: abilityScores({ [Ability.DEX]: 14 }),
      loadout: loadout()
        .withProficiencies(equipmentProficiencies().withArmorTraining(ArmorCategory.LIGHT).withShieldTraining())
        .withArmor(Armor.LEATHER)
        .withShield(Shield.STANDARD),
      effects: activeEffects().with(acBonus(5).withSource("Shield")),
    });
    expect(hero.armorClass).toBe(20);
    expect(hero.armorClassBreakdown.flatBonus).toBe(5);
  });

  it("applies flat, multiply, and condition reductions to effectiveSpeed", () => {
    const hero = makeCreature({
      speed: speed(30).withFly(40),
      conditions: conditions().withExhaustion(1),
      effects: activeEffects().with([
        flatSpeedModifier(10).withSource("Longstrider"),
        multiplySpeedModifier(2).withSource("Haste"),
      ]),
    });
    expect(hero.effectiveSpeed).toEqual({ walk: 70, fly: 90, hover: false });
  });

  it("zeros effectiveSpeed when a SET_ZERO speed effect is active", () => {
    const hero = makeCreature({
      speed: speed(30),
      effects: activeEffects().with(zeroSpeedModifier().withSource("Sentinel")),
    });
    expect(hero.effectiveSpeed).toEqual({ walk: 0, hover: false });
  });

  it("updates effects via withEffects", () => {
    const nextEffects = activeEffects().with(acBonus(2).withSource("Shield of Faith"));
    const updated = makeCreature().withEffects(nextEffects);
    expect(updated.effects).toBe(nextEffects);
  });

  it("returns the same instance when withEffects receives the same reference", () => {
    const hero = makeCreature();
    expect(hero.withEffects(hero.effects)).toBe(hero);
  });

  it("preserves active effects across shapeShift", () => {
    const shield = activeEffects().with(acBonus(5).withSource("Shield"));
    const hero = makeCreature({ effects: shield });
    const wolf = makeCreature({ id: "wolf", name: "Wolf" });
    expect(hero.shapeShift(wolf, ShapeShiftRule.POLYMORPH).effects).toBe(shield);
  });

  it("preserves active effects across revertForm", () => {
    const shield = activeEffects().with(acBonus(5).withSource("Shield"));
    const hero = makeCreature({ effects: shield });
    const wolf = makeCreature({ id: "wolf", name: "Wolf" });
    expect(hero.shapeShift(wolf, ShapeShiftRule.POLYMORPH).revertForm().effects).toBe(shield);
  });

  it("ticks both conditions and effects in advanceTime", () => {
    const duration = new TimeDuration({ rounds: 1 });
    const hero = makeCreature({
      conditions: conditions().withCondition(Condition.BLINDED, { duration }),
      effects: activeEffects().with(acBonus(2).withDuration(duration)),
    });
    const next = hero.advanceTime({ rounds: 1 });
    expect(next.conditions.has(Condition.BLINDED)).toBe(false);
    expect(next.effects.entries).toEqual([]);
  });

  it("returns the same instance from advanceTime when neither conditions nor effects change", () => {
    const hero = makeCreature();
    expect(hero.advanceTime({ rounds: 1 })).toBe(hero);
  });

  it("ticks both conditions and effects in advanceTurn", () => {
    const duration = new TurnDuration("pc-1", TurnPhase.START, 1);
    const hero = makeCreature({
      conditions: conditions().withCondition(Condition.PRONE, { duration }),
      effects: activeEffects().with(acBonus(5).withDuration(duration)),
    });
    const next = hero.advanceTurn("pc-1", TurnPhase.START);
    expect(next.conditions.has(Condition.PRONE)).toBe(false);
    expect(next.effects.entries).toEqual([]);
  });

  it("returns the same instance from advanceTurn when neither conditions nor effects change", () => {
    const hero = makeCreature();
    expect(hero.advanceTurn("pc-1", TurnPhase.START)).toBe(hero);
  });

  it("ticks both conditions and effects in finishRest", () => {
    const duration = new RestDuration(RestExpiry.SHORT);
    const hero = makeCreature({
      conditions: conditions().withCondition(Condition.POISONED, { duration }),
      effects: activeEffects().with(acBonus(2).withDuration(duration)),
    });
    const next = hero.finishRest(RestType.SHORT);
    expect(next.conditions.has(Condition.POISONED)).toBe(false);
    expect(next.effects.entries).toEqual([]);
  });

  it("returns the same instance from finishRest when neither conditions nor effects change", () => {
    const hero = makeCreature();
    expect(hero.finishRest(RestType.SHORT)).toBe(hero);
  });

  it("ticks both conditions and effects in endConcentration", () => {
    const duration = new ConcentrationDuration("wiz-1", { effectId: "spell-1" });
    const hero = makeCreature({
      conditions: conditions().withCondition(Condition.PARALYZED, { duration }),
      effects: activeEffects().with(acBonus(2).withDuration(duration)),
    });
    const next = hero.endConcentration("wiz-1", "spell-1");
    expect(next.conditions.has(Condition.PARALYZED)).toBe(false);
    expect(next.effects.entries).toEqual([]);
  });

  it("returns the same instance from endConcentration when neither conditions nor effects change", () => {
    const hero = makeCreature();
    expect(hero.endConcentration("wiz-1")).toBe(hero);
  });

  it("serializes effects in Creature JSON", () => {
    const hero = makeCreature({
      effects: activeEffects().with(acBonus(2).withSource("Shield of Faith")),
    });
    const parsed = JSON.parse(JSON.stringify(hero)) as { effects: { entries: unknown[] } };
    expect(parsed.effects.entries).toHaveLength(1);
  });
});
