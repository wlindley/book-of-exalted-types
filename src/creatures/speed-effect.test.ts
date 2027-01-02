import { describe, expect, it } from "vitest";
import { ConcentrationDuration, TimeDuration, TurnDuration, TurnPhase } from "../duration/index.js";
import {
  ALL_SPEED_MODIFIER_MODES, ActiveEffectKind, FlatSpeedModifierEffect, MultiplySpeedModifierEffect,
  SpeedModifierMode, ZeroSpeedModifierEffect, flatSpeedModifier, multiplySpeedModifier, zeroSpeedModifier,
} from "./index.js";

describe("SpeedModifierEffect", () => {
  it("exports frozen ALL_SPEED_MODIFIER_MODES", () => {
    expect(Object.isFrozen(ALL_SPEED_MODIFIER_MODES)).toBe(true);
    expect(ALL_SPEED_MODIFIER_MODES).toEqual([
      SpeedModifierMode.FLAT, SpeedModifierMode.MULTIPLY, SpeedModifierMode.SET_ZERO,
    ]);
  });

  it("builds a frozen FlatSpeedModifierEffect with stacking cap for non-stacking effects like Slow", () => {
    const effect = flatSpeedModifier(-10).withCap(-10, "  slow ").withSource("Slow").withDuration({ rounds: 1 });
    expect(effect).toBeInstanceOf(FlatSpeedModifierEffect);
    expect(Object.isFrozen(effect)).toBe(true);
    expect(effect).toEqual({
      kind: ActiveEffectKind.SPEED_MODIFIER, mode: SpeedModifierMode.FLAT,
      value: -10, stackingGroup: "slow", cap: -10, source: "Slow", duration: new TimeDuration(6),
    });
  });

  it("allows zero and normalizes -0 on FlatSpeedModifierEffect", () => {
    expect(Object.is(flatSpeedModifier(-0).value, 0)).toBe(true);
  });

  it("preserves absent stacking fields when chaining metadata on FlatSpeedModifierEffect", () => {
    const effect = flatSpeedModifier(10).withSource("Longstrider");
    expect(effect.source).toBe("Longstrider");
    expect(effect.stackingGroup).toBeUndefined();
    expect(effect.cap).toBeUndefined();
  });

  it("allows setting a stackingGroup without a cap via withStackingGroup", () => {
    const effect = flatSpeedModifier(5).withStackingGroup("  aura ");
    expect(effect.stackingGroup).toBe("aura");
    expect(effect.cap).toBeUndefined();
  });

  it("preserves cap when changing stackingGroup via withStackingGroup", () => {
    const effect = flatSpeedModifier(-10).withCap(-10, "a").withStackingGroup("b");
    expect(effect.stackingGroup).toBe("b");
    expect(effect.cap).toBe(-10);
  });

  it("returns this from withStackingGroup when unchanged (no-op identity)", () => { const e = flatSpeedModifier(-10).withCap(-10, "slow"); expect(e.withStackingGroup("  slow ")).toBe(e); });
  it("returns this from withCap when unchanged (no-op identity)", () => { const e = flatSpeedModifier(-10).withCap(-10, "slow"); expect(e.withCap(-10, "  slow ")).toBe(e); });

  it("rejects cap without stackingGroup in constructor", () => {
    expect(() => new FlatSpeedModifierEffect({ value: -10, cap: -10 })).toThrow(RangeError);
  });

  it("rejects cap with opposite sign on negative FlatSpeedModifierEffect", () => {
    expect(() => flatSpeedModifier(-10).withCap(10, "slow")).toThrow(RangeError);
  });

  it("rejects cap with opposite sign on positive FlatSpeedModifierEffect", () => {
    expect(() => flatSpeedModifier(10).withCap(-10, "boost")).toThrow(RangeError);
  });

  it("rejects zero cap on FlatSpeedModifierEffect", () => {
    expect(() => flatSpeedModifier(-10).withCap(0, "slow")).toThrow(RangeError);
  });

  it("rejects non-integer value on FlatSpeedModifierEffect", () => {
    expect(() => flatSpeedModifier(1.5)).toThrow(RangeError);
  });

  it("rejects blank stackingGroup on FlatSpeedModifierEffect", () => {
    expect(() => flatSpeedModifier(-10).withStackingGroup("   ")).toThrow(RangeError);
  });

  it("builds a frozen MultiplySpeedModifierEffect for scaling effects like Haste", () => {
    const duration = new ConcentrationDuration("wizard-1", { duration: { minutes: 1 } });
    const effect = multiplySpeedModifier(2).withSource("Haste").withDuration(duration);
    expect(effect).toBeInstanceOf(MultiplySpeedModifierEffect);
    expect(Object.isFrozen(effect)).toBe(true);
    expect(effect.value).toBe(2);
  });

  it("rejects zero multiplier on MultiplySpeedModifierEffect", () => { expect(() => multiplySpeedModifier(0)).toThrow(RangeError); });
  it("rejects negative multiplier on MultiplySpeedModifierEffect", () => { expect(() => multiplySpeedModifier(-2)).toThrow(RangeError); });
  it("rejects NaN multiplier on MultiplySpeedModifierEffect", () => { expect(() => multiplySpeedModifier(Number.NaN)).toThrow(RangeError); });
  it("rejects Infinity multiplier on MultiplySpeedModifierEffect", () => { expect(() => multiplySpeedModifier(Number.POSITIVE_INFINITY)).toThrow(RangeError); });

  it("builds a frozen ZeroSpeedModifierEffect for rooting effects like Sentinel", () => {
    const effect = zeroSpeedModifier().withSource("Sentinel").withDuration(new TurnDuration("gob-1", TurnPhase.END));
    expect(effect).toBeInstanceOf(ZeroSpeedModifierEffect);
    expect(Object.isFrozen(effect)).toBe(true);
    expect(effect.mode).toBe(SpeedModifierMode.SET_ZERO);
  });

  it("treats identical FlatSpeedModifierEffects as equal", () => { expect(flatSpeedModifier(-10).withCap(-10, "slow").equals(flatSpeedModifier(-10).withCap(-10, "slow"))).toBe(true); });
  it("treats FlatSpeedModifierEffects with different values as unequal", () => { expect(flatSpeedModifier(-10).equals(flatSpeedModifier(-5))).toBe(false); });
  it("treats identical MultiplySpeedModifierEffects as equal", () => { expect(multiplySpeedModifier(2).equals(multiplySpeedModifier(2))).toBe(true); });
  it("treats identical ZeroSpeedModifierEffects as equal", () => { expect(zeroSpeedModifier().equals(zeroSpeedModifier())).toBe(true); });
  it("treats ZeroSpeedModifierEffect and MultiplySpeedModifierEffect as unequal", () => { expect(zeroSpeedModifier().equals(multiplySpeedModifier(2))).toBe(false); });

  it("round-trips FlatSpeedModifierEffect through JSON and constructor", () => {
    const original = flatSpeedModifier(-10).withCap(-10, "slow").withSource("Slow");
    expect(new FlatSpeedModifierEffect(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("round-trips MultiplySpeedModifierEffect through JSON and constructor", () => {
    const original = multiplySpeedModifier(2).withSource("Haste");
    expect(new MultiplySpeedModifierEffect(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("round-trips ZeroSpeedModifierEffect through JSON and constructor", () => {
    const original = zeroSpeedModifier().withSource("Sentinel");
    expect(new ZeroSpeedModifierEffect(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });
});
