import { describe, expect, it } from "vitest";
import { D4, Die, dice } from "../dice/index.js";
import { TurnDuration, TurnPhase } from "../duration/index.js";
import {
  ActiveEffectKind, ActiveEffects, D20ModifierEffect, D20ModifierScope, acBonus, activeEffects,
  customEffect, d20Modifier, flatSpeedModifier, hiddenEffect, multiplySpeedModifier, zeroSpeedModifier,
} from "./index.js";

describe("ActiveEffects", () => {
  it("returns a shared frozen empty instance from activeEffects()", () => {
    const empty = activeEffects();
    expect(activeEffects()).toBe(empty);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(empty.entries).toEqual([]);
  });

  it("replaces an existing entry with the same id in place", () => {
    const first = acBonus(2).withId("shield").withSource("Shield of Faith");
    const second = hiddenEffect(15).withId("hide");
    const replaced = acBonus(5).withId("shield").withSource("Shield");
    expect(activeEffects().with([first, second]).with(replaced).entries).toEqual([replaced, second]);
  });

  it("deduplicates identical id-less entries via equals and returns this (no-op identity)", () => {
    const state = activeEffects().with(acBonus(5).withSource("Shield"));
    expect(state.with(acBonus(5).withSource("Shield"))).toBe(state);
  });

  it("returns this when with receives an empty array (no-op identity)", () => {
    const state = activeEffects().with(acBonus(5).withId("shield"));
    expect(state.with([])).toBe(state);
  });

  it("returns this when with receives an unchanged id entry (no-op identity)", () => {
    const state = activeEffects().with(acBonus(5).withId("shield"));
    expect(state.with(acBonus(5).withId("shield"))).toBe(state);
  });

  it("reports true from has for a matching trimmed id", () => { expect(activeEffects().with(acBonus(5).withId("shield")).has("  shield ")).toBe(true); });
  it("reports false from has for a missing id", () => { expect(activeEffects().with(acBonus(5).withId("shield")).has("missing")).toBe(false); });
  it("retrieves a matching entry by trimmed id via effect", () => { const s = acBonus(5).withId("shield"); expect(activeEffects().with(s).effect("  shield ")).toBe(s); });
  it("returns undefined from effect for a missing id", () => { expect(activeEffects().with(acBonus(5).withId("shield")).effect("missing")).toBeUndefined(); });

  it("removes a matching effect by trimmed id string", () => {
    const hide = hiddenEffect(16).withId("hide");
    expect(activeEffects().with([acBonus(5).withId("shield"), hide]).without("  shield ").entries).toEqual([hide]);
  });

  it("removes matching effects by kind filter", () => {
    const shield = acBonus(5);
    expect(activeEffects().with([shield, hiddenEffect(16)]).without({ kind: ActiveEffectKind.HIDDEN }).entries).toEqual([shield]);
  });

  it("removes matching effects by trimmed source filter", () => {
    const hide = hiddenEffect(16).withSource("Hide");
    expect(activeEffects().with([acBonus(5).withSource("Shield"), hide]).without({ source: "  Shield " }).entries).toEqual([hide]);
  });

  it("removes matching effects by originId filter", () => {
    const shield = acBonus(5).withOrigin("w-1");
    expect(activeEffects().with([shield, hiddenEffect(16).withOrigin("r-1")]).without({ originId: "  r-1 " }).entries).toEqual([shield]);
  });

  it("requires all specified filter fields to match (AND semantics)", () => {
    const keep = acBonus(2).withSource("Shield").withOrigin("w-2");
    const drop = acBonus(5).withSource("Shield").withOrigin("w-1");
    expect(activeEffects().with([keep, drop]).without({ kind: ActiveEffectKind.AC_BONUS, source: "Shield", originId: "w-1" }).entries).toEqual([keep]);
  });

  it("returns this when without(id) matches no entries (no-op identity)", () => {
    const state = activeEffects().with(acBonus(5).withId("shield"));
    expect(state.without("nonexistent")).toBe(state);
  });

  it("returns this when without(filter) matches no entries (no-op identity)", () => {
    const state = activeEffects().with(acBonus(5).withId("shield"));
    expect(state.without({ source: "None" })).toBe(state);
  });

  it("exposes frozen acBonuses entries ignoring non-AC effects", () => {
    const state = activeEffects().with([acBonus(5).withSource("Shield"), acBonus(-2), hiddenEffect(15)]);
    expect(state.acBonuses).toEqual([{ value: 5, source: "Shield" }, { value: -2 }]);
  });

  it("sums total acBonus across AC bonus effects", () => {
    const state = activeEffects().with([acBonus(5).withSource("Shield"), acBonus(-2), hiddenEffect(15)]);
    expect(state.acBonus).toBe(3);
  });

  it("rejects acBonus sum exceeding Number.MAX_SAFE_INTEGER", () => {
    const state = activeEffects().with([acBonus(Number.MAX_SAFE_INTEGER).withId("a"), acBonus(1).withId("b")]);
    expect(() => state.acBonus).toThrow(RangeError);
  });

  it("returns undefined from hidden when no HiddenEffect is active", () => {
    expect(activeEffects().with(acBonus(5)).hidden).toBeUndefined();
  });

  it("returns the highest stealthDc HiddenEffect when multiple are active", () => {
    const low = hiddenEffect(14).withId("h1");
    const high = hiddenEffect(19).withId("h2");
    expect(activeEffects().with([low, high]).hidden).toBe(high);
  });

  it("round-trips all ActiveEffect classes through JSON and ActiveEffects constructor", () => {
    const original = activeEffects().with([
      acBonus(5).withId("shield").withSource("Shield").withDuration(new TurnDuration("w-1", TurnPhase.START)),
      flatSpeedModifier(-10).withCap(-10, "slow"),
      multiplySpeedModifier(2).withSource("Haste"),
      zeroSpeedModifier().withSource("Sentinel"),
      d20Modifier(D20ModifierScope.SAVES).withId("bless").plus(dice(1, D4)),
      hiddenEffect(18),
      customEffect("srd:blink").withData({ active: true }),
    ]);
    const restored = new ActiveEffects(JSON.parse(JSON.stringify(original)));
    expect(restored).toEqual(original);
    expect(restored.effect("shield")?.duration).toBeInstanceOf(TurnDuration);
    const bless = restored.effect("bless");
    expect(bless).toBeInstanceOf(D20ModifierEffect);
    expect((bless as D20ModifierEffect).bonus.groups[0]?.die).toBeInstanceOf(Die);
  });

  it("rejects blank id in has", () => { expect(() => activeEffects().has("   ")).toThrow(RangeError); });
  it("rejects blank id in effect", () => { expect(() => activeEffects().effect("   ")).toThrow(RangeError); });
  it("rejects blank id in without", () => { expect(() => activeEffects().without("   ")).toThrow(RangeError); });
  it("rejects blank source in without filter", () => { expect(() => activeEffects().without({ source: "   " })).toThrow(RangeError); });
  it("rejects blank originId in without filter", () => { expect(() => activeEffects().without({ originId: "   " })).toThrow(RangeError); });
  it("rejects empty filter object in without", () => { expect(() => activeEffects().without({})).toThrow(RangeError); });
});
