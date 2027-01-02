import { describe, expect, it } from "vitest";
import {
  acBonus, activeEffects, flatSpeedModifier, multiplySpeedModifier, speed, zeroSpeedModifier,
} from "./index.js";

describe("ActiveEffects.speedAdjustment", () => {
  it("returns neutral frozen adjustment when empty", () => {
    const adjustment = activeEffects().speedAdjustment;
    expect(adjustment).toEqual({ flatDelta: 0, multiplier: 1, zero: false });
    expect(Object.isFrozen(adjustment)).toBe(true);
  });

  it("ignores non-speed effects", () => {
    expect(activeEffects().with(acBonus(5)).speedAdjustment).toEqual({ flatDelta: 0, multiplier: 1, zero: false });
  });

  it("sums ungrouped flat speed modifiers", () => {
    const state = activeEffects().with([flatSpeedModifier(10), flatSpeedModifier(-10), flatSpeedModifier(5)]);
    expect(state.speedAdjustment.flatDelta).toBe(5);
  });

  it("normalizes cancelling flat modifiers to +0", () => {
    const state = activeEffects().with([flatSpeedModifier(10), flatSpeedModifier(-10)]);
    expect(Object.is(state.speedAdjustment.flatDelta, 0)).toBe(true);
  });

  it("caps repeated Slow hits by the tightest negative cap in a stackingGroup", () => {
    const state = activeEffects().with([
      flatSpeedModifier(-10).withCap(-15, "slow").withId("slow-1"),
      flatSpeedModifier(-10).withCap(-10, "slow").withId("slow-2"),
      flatSpeedModifier(-10).withCap(-20, "slow").withId("slow-3"),
    ]);
    expect(state.speedAdjustment.flatDelta).toBe(-10);
  });

  it("keeps negative grouped sum unchanged when not reaching the cap", () => {
    const state = activeEffects().with(flatSpeedModifier(-5).withCap(-10, "slow"));
    expect(state.speedAdjustment.flatDelta).toBe(-5);
  });

  it("caps stacked positive flat modifiers by the tightest positive cap", () => {
    const state = activeEffects().with([
      flatSpeedModifier(10).withCap(15, "boost").withId("b1"),
      flatSpeedModifier(10).withCap(12, "boost").withId("b2"),
      flatSpeedModifier(10).withCap(20, "boost").withId("b3"),
    ]);
    expect(state.speedAdjustment.flatDelta).toBe(12);
  });

  it("keeps positive grouped sum unchanged when not reaching the cap", () => {
    const state = activeEffects().with(flatSpeedModifier(5).withCap(10, "boost"));
    expect(state.speedAdjustment.flatDelta).toBe(5);
  });

  it("applies positive and negative caps order-independently in a mixed-sign stackingGroup", () => {
    const negFirst = activeEffects().with([
      flatSpeedModifier(-10).withCap(-10, "mix").withId("a"),
      flatSpeedModifier(30).withCap(15, "mix").withId("b"),
    ]);
    const posFirst = activeEffects().with([
      flatSpeedModifier(30).withCap(15, "mix").withId("b"),
      flatSpeedModifier(-10).withCap(-10, "mix").withId("a"),
    ]);
    expect(negFirst.speedAdjustment.flatDelta).toBe(15);
    expect(posFirst.speedAdjustment.flatDelta).toBe(15);
  });

  it("clamps a negative mixed-sign stackingGroup total by its negative cap", () => {
    const state = activeEffects().with([
      flatSpeedModifier(10).withCap(10, "mix").withId("a"),
      flatSpeedModifier(-30).withCap(-15, "mix").withId("b"),
    ]);
    expect(state.speedAdjustment.flatDelta).toBe(-15);
  });

  it("sums capped and uncapped entries across multiple stackingGroups", () => {
    const state = activeEffects().with([
      flatSpeedModifier(-5).withCap(-10, "g1").withId("a"),
      flatSpeedModifier(-10).withStackingGroup("g1").withId("b"),
      flatSpeedModifier(5).withStackingGroup("g2").withId("c"),
      flatSpeedModifier(5).withStackingGroup("g2").withId("d"),
    ]);
    expect(state.speedAdjustment.flatDelta).toBe(0);
  });

  it("multiplies stacked MULTIPLY modifiers together", () => {
    const state = activeEffects().with([multiplySpeedModifier(0.5).withId("a"), multiplySpeedModifier(0.5).withId("b")]);
    expect(state.speedAdjustment.multiplier).toBe(0.25);
  });

  it("applies flatDelta and reduction before multiplier", () => {
    const buffAndSlow = activeEffects().with([
      flatSpeedModifier(10).withSource("Longstrider"),
      flatSpeedModifier(-10).withCap(-10, "slow").withId("slow-1"),
      flatSpeedModifier(-10).withCap(-10, "slow").withId("slow-2"),
      multiplySpeedModifier(2).withSource("Haste"),
    ]);
    expect(speed(30).effective({ ...buffAndSlow.speedAdjustment, reduction: 5 }).walk).toBe(50);
  });

  it("overrides non-zero speed adjustments to 0 when SET_ZERO is active", () => {
    const rooted = activeEffects().with([
      flatSpeedModifier(10).withSource("Longstrider"),
      multiplySpeedModifier(2).withSource("Haste"),
      zeroSpeedModifier().withSource("Sentinel"),
    ]);
    expect(speed(30).effective({ ...rooted.speedAdjustment, reduction: 5 }).walk).toBe(0);
  });

  it("rejects flatDelta sum exceeding Number.MAX_SAFE_INTEGER", () => {
    const state = activeEffects().with([
      flatSpeedModifier(Number.MAX_SAFE_INTEGER).withId("a"),
      flatSpeedModifier(1).withId("b"),
    ]);
    expect(() => state.speedAdjustment).toThrow(RangeError);
  });

  it("rejects stacked multiplier overflow to Infinity", () => {
    const state = activeEffects().with([multiplySpeedModifier(1e200).withId("a"), multiplySpeedModifier(1e200).withId("b")]);
    expect(() => state.speedAdjustment).toThrow(RangeError);
  });

  it("rejects stacked multiplier underflow to 0", () => {
    const state = activeEffects().with([multiplySpeedModifier(1e-200).withId("a"), multiplySpeedModifier(1e-200).withId("b")]);
    expect(() => state.speedAdjustment).toThrow(RangeError);
  });
});
