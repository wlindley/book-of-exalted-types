import { describe, expect, it } from "vitest";
import { Condition, conditions } from "../conditions/index.js";
import { hitPoints } from "../defenses/index.js";
import {
  ConcentrationDuration, INDEFINITE_DURATION, RestDuration, RestExpiry, RestType,
  TimeDuration, TurnDuration, TurnPhase,
} from "../duration/index.js";
import { makeCreature } from "../testing/creature.js";
import { Creature, ShapeShiftRule, acBonus, activeEffects } from "./index.js";

describe("Creature concentration", () => {
  it("defaults concentration to undefined", () => { expect(makeCreature().concentration).toBeUndefined(); });
  it("omits concentration from serialized JSON when absent", () => { expect("concentration" in JSON.parse(JSON.stringify(makeCreature()))).toBe(false); });

  it("sets frozen concentration with trimmed effectId and default indefinite duration", () => {
    const hero = makeCreature().withConcentration({ effectId: "  bless " });
    expect(hero.concentration).toEqual({ effectId: "bless", duration: INDEFINITE_DURATION });
    expect(Object.isFrozen(hero.concentration)).toBe(true);
  });

  it("omits source from serialized concentration JSON when source is omitted", () => {
    expect("source" in JSON.parse(JSON.stringify(makeCreature().withConcentration({ effectId: "bless" }))).concentration).toBe(false);
  });

  it("normalizes concentration source and duration", () => {
    const hero = makeCreature().withConcentration({ effectId: "haste", source: "  Haste ", duration: { minutes: 1 } });
    expect(hero.concentration).toEqual({ effectId: "haste", source: "Haste", duration: new TimeDuration(60) });
  });

  it("returns this from withConcentration when unchanged (no-op identity)", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless", source: "Bless", duration: { minutes: 1 } });
    expect(hero.withConcentration({ effectId: "  bless ", source: "Bless", duration: { minutes: 1 } })).toBe(hero);
  });

  it("replaces concentration when only effectId changes", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless", source: "Spell", duration: { minutes: 1 } });
    expect(hero.withConcentration({ effectId: "bane", source: "Spell", duration: { minutes: 1 } }).concentration?.effectId).toBe("bane");
  });

  it("replaces concentration when only source changes", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless", source: "Scroll", duration: { minutes: 1 } });
    expect(hero.withConcentration({ effectId: "bless", source: "Cleric", duration: { minutes: 1 } }).concentration?.source).toBe("Cleric");
  });

  it("replaces concentration when only duration changes", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless", source: "Bless", duration: { minutes: 1 } });
    expect(hero.withConcentration({ effectId: "bless", source: "Bless", duration: { minutes: 10 } }).concentration?.duration).toEqual(new TimeDuration(600));
  });

  it("clears concentration via withoutConcentration", () => { expect(makeCreature().withConcentration({ effectId: "bless" }).withoutConcentration().concentration).toBeUndefined(); });
  it("returns this from withoutConcentration when already absent (no-op identity)", () => { const h = makeCreature(); expect(h.withoutConcentration()).toBe(h); });

  it("rejects blank concentration effectId in withConcentration", () => { expect(() => makeCreature().withConcentration({ effectId: "   " })).toThrow(RangeError); });
  it("rejects blank concentration source", () => { expect(() => makeCreature().withConcentration({ effectId: "bless", source: "  " })).toThrow(RangeError); });
  it("rejects blank concentration effectId in Creature constructor", () => { expect(() => makeCreature({ concentration: { effectId: "   " } })).toThrow(RangeError); });

  it("preserves concentration across unrelated Creature updates", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless", duration: { minutes: 1 } });
    expect(hero.withName("Seoni").concentration).toEqual(hero.concentration);
  });

  it("preserves concentration across shapeShift", () => {
    const druid = makeCreature().withConcentration({ effectId: "shield-of-faith", duration: { minutes: 10 } });
    const wolf = makeCreature({ id: "wolf", name: "Wolf", hitPoints: hitPoints(11) });
    expect(druid.shapeShift(wolf, ShapeShiftRule.wildShape()).concentration).toEqual(druid.concentration);
  });

  it("preserves concentration across revertForm", () => {
    const druid = makeCreature().withConcentration({ effectId: "shield-of-faith", duration: { minutes: 10 } });
    const wolf = makeCreature({ id: "wolf", name: "Wolf", hitPoints: hitPoints(11) });
    expect(druid.shapeShift(wolf, ShapeShiftRule.wildShape()).revertForm().concentration).toEqual(druid.concentration);
  });

  it("decrements concentration duration in advanceTime without expiring early", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless", duration: { rounds: 2 } });
    expect(hero.advanceTime({ rounds: 1 }).concentration?.duration).toEqual(new TimeDuration(6));
  });

  it("clears concentration in advanceTime when duration expires", () => {
    expect(makeCreature().withConcentration({ effectId: "bless", duration: { rounds: 1 } }).advanceTime({ rounds: 1 }).concentration).toBeUndefined();
  });

  it("returns this from advanceTime when concentration duration does not change", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless" });
    expect(hero.advanceTime({ rounds: 1 })).toBe(hero);
  });

  it("decrements multi-turn concentration in advanceTurn without expiring early", () => {
    const hero = makeCreature().withConcentration({ effectId: "ready", duration: new TurnDuration("pc-1", TurnPhase.START, 2) });
    expect(hero.advanceTurn("pc-1", TurnPhase.START).concentration?.duration).toEqual(new TurnDuration("pc-1", TurnPhase.START, 1));
  });

  it("clears turn-based concentration in advanceTurn when duration expires", () => {
    const hero = makeCreature().withConcentration({ effectId: "ready-spell", duration: new TurnDuration("pc-1", TurnPhase.START, 1) });
    expect(hero.advanceTurn("pc-1", TurnPhase.START).concentration).toBeUndefined();
  });

  it("returns this from advanceTurn when concentration duration does not change", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless" });
    expect(hero.advanceTurn("pc-1", TurnPhase.START)).toBe(hero);
  });

  it("clears rest-based concentration in finishRest when duration expires", () => {
    const hero = makeCreature().withConcentration({ effectId: "aura", duration: new RestDuration(RestExpiry.SHORT) });
    expect(hero.finishRest(RestType.SHORT).concentration).toBeUndefined();
  });

  it("returns this from finishRest when concentration duration does not change", () => {
    const hero = makeCreature().withConcentration({ effectId: "bless" });
    expect(hero.finishRest(RestType.SHORT)).toBe(hero);
  });

  it("clears concentration, effects, and conditions together in endConcentration", () => {
    const duration = new ConcentrationDuration("wiz-1", { effectId: "bless" });
    const hero = makeCreature({
      id: "wiz-1",
      conditions: conditions().withCondition(Condition.INVISIBLE, { duration }),
      effects: activeEffects().with(acBonus(2).withDuration(duration)),
    }).withConcentration({ effectId: "bless" });
    const ended = hero.endConcentration("  wiz-1 ", "  bless ");
    expect(ended.concentration).toBeUndefined();
    expect(ended.effects.entries).toEqual([]);
    expect(ended.conditions.has(Condition.INVISIBLE)).toBe(false);
  });

  it("clears own concentration when endConcentration omits effectId", () => {
    expect(makeCreature({ id: "wiz-1" }).withConcentration({ effectId: "bless" }).endConcentration("wiz-1").concentration).toBeUndefined();
  });

  it("keeps own concentration when endConcentration targets a different effectId", () => {
    const hero = makeCreature({ id: "wiz-1" }).withConcentration({ effectId: "bless" });
    expect(hero.endConcentration("wiz-1", "bane")).toBe(hero);
  });

  it("keeps own concentration when endConcentration targets a different casterId", () => {
    const hero = makeCreature({ id: "wiz-1" }).withConcentration({ effectId: "bless" });
    expect(hero.endConcentration("cleric-1", "bless")).toBe(hero);
  });

  it("rejects blank casterId in endConcentration", () => { expect(() => makeCreature().endConcentration("   ")).toThrow(RangeError); });
  it("rejects blank effectId in endConcentration", () => { expect(() => makeCreature().endConcentration("wiz-1", "   ")).toThrow(RangeError); });

  it("round-trips Creature concentration through JSON", () => {
    const original = makeCreature({ concentration: { effectId: "bless", source: "Bless", duration: { minutes: 1 } } });
    const parsed = JSON.parse(JSON.stringify(original));
    const restored = new Creature({ ...original, concentration: parsed.concentration });
    expect(restored.concentration).toEqual(original.concentration);
    expect(restored.concentration?.duration).toBeInstanceOf(TimeDuration);
  });
});
