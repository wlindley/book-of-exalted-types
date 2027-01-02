import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { ConcentrationDuration, TurnDuration, TurnPhase } from "../duration/index.js";
import { makeCreature } from "../testing/creature.js";
import {
  ActiveEffectBase, ActiveEffectKind, ActiveEffects, CompositeEffect, D20ModifierScope,
  acBonus, acFormula, activeEffects, compositeEffect, d20Modifier, hiddenEffect,
  multiplySpeedModifier, speed,
} from "./index.js";

describe("CompositeEffect", () => {
  it("bundles effects into a frozen CompositeEffect with shared metadata", () => {
    const duration = new ConcentrationDuration("wiz-1", { effectId: "haste" });
    const haste = compositeEffect([
      acBonus(2),
      multiplySpeedModifier(2),
      d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX).withAdvantage(),
    ])
      .withId("haste").withSource("Haste").withOrigin("wiz-1").withDuration(duration);
    expect(haste).toBeInstanceOf(CompositeEffect);
    expect(haste).toBeInstanceOf(ActiveEffectBase);
    expect(Object.isFrozen(haste)).toBe(true);
    expect(Object.isFrozen(haste.effects)).toBe(true);
    expect(haste.kind).toBe(ActiveEffectKind.COMPOSITE);
    expect(haste.effects).toHaveLength(3);
  });

  it("appends effects via fluent with()", () => {
    const expanded = compositeEffect(acBonus(2)).withSource("Haste").with(multiplySpeedModifier(2));
    expect(expanded.effects).toHaveLength(2);
    expect(expanded.source).toBe("Haste");
  });

  it("returns this from with() when given an empty array (no-op identity)", () => {
    const base = compositeEffect(acBonus(2)).withSource("Haste");
    expect(base.with([])).toBe(base);
  });

  it("rejects empty effects array", () => { expect(() => compositeEffect([])).toThrow(RangeError); });

  it("treats identical CompositeEffects as equal", () => { expect(compositeEffect([acBonus(2), multiplySpeedModifier(2)]).withSource("Haste").equals(compositeEffect([acBonus(2), multiplySpeedModifier(2)]).withSource("Haste"))).toBe(true); });
  it("treats CompositeEffects with different lengths as unequal", () => { expect(compositeEffect([acBonus(2), multiplySpeedModifier(2)]).equals(compositeEffect([acBonus(2)]))).toBe(false); });
  it("treats CompositeEffect and AcBonusEffect as unequal", () => { expect(compositeEffect([acBonus(2)]).equals(acBonus(2))).toBe(false); });

  it("flattens AC bonuses, formulas, speed, and hidden effects across nested composites", () => {
    const nested = compositeEffect([
      acBonus(2),
      compositeEffect([acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true }), multiplySpeedModifier(2)]),
      compositeEffect([hiddenEffect(19)]).withOrigin("inner-origin"),
    ]).withSource("Super Buff").withOrigin("outer-origin");
    const state = activeEffects().with(nested);
    expect(state.acBonuses).toEqual([{ value: 2, source: "Super Buff" }]);
    expect(state.acBonus).toBe(2);
    expect(state.acFormulas[0]?.label).toBe("Super Buff");
    expect(state.speedAdjustment).toEqual({ flatDelta: 0, multiplier: 2, zero: false });
    expect(state.hidden?.stealthDc).toBe(19);
    expect(state.hidden?.originId).toBe("inner-origin");
  });

  it("inherits outer composite originId when an inner composite omits originId", () => {
    const nested = compositeEffect([compositeEffect([hiddenEffect(17)])]).withOrigin("outer-origin");
    expect(activeEffects().with(nested).hidden?.originId).toBe("outer-origin");
  });

  it("preserves explicit child source over parent composite source", () => {
    const bundle = compositeEffect([acBonus(2).withSource("Child Source")]).withSource("Parent");
    expect(activeEffects().with(bundle).acBonuses).toEqual([{ value: 2, source: "Child Source" }]);
  });

  it("applies composite AC and speed effects to Creature derived properties", () => {
    const haste = compositeEffect([acBonus(2), multiplySpeedModifier(2)]).withId("haste").withSource("Haste");
    const hero = makeCreature({ speed: speed(30), effects: activeEffects().with(haste) });
    expect(hero.armorClass).toBe(12);
    expect(hero.effectiveSpeed.walk).toBe(60);
  });

  it("expires composite AC and speed effects atomically on endConcentration", () => {
    const haste = compositeEffect([acBonus(2), multiplySpeedModifier(2)])
      .withId("haste").withSource("Haste").withOrigin("wiz-1")
      .withDuration(new ConcentrationDuration("wiz-1", { effectId: "haste" }));
    const ended = makeCreature({ speed: speed(30), effects: activeEffects().with(haste) }).endConcentration("wiz-1", "haste");
    expect(ended.effects.entries).toEqual([]);
    expect(ended.armorClass).toBe(10);
    expect(ended.effectiveSpeed.walk).toBe(30);
  });

  it("round-trips CompositeEffect through ActiveEffects JSON", () => {
    const dodge = compositeEffect([
      d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withRequireTargetCanSee().withRequireActiveSpeed(),
      d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX).withAdvantage(),
    ]).withId("dodge").withSource("Dodge").withDuration(new TurnDuration("pc-1", TurnPhase.START));
    const original = activeEffects().with(dodge);
    const restored = new ActiveEffects(JSON.parse(JSON.stringify(original)));
    expect(restored.entries[0]).toBeInstanceOf(CompositeEffect);
    expect(restored.entries[0]?.equals(dodge)).toBe(true);
  });
});
