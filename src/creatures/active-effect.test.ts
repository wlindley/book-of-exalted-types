import { describe, expect, it } from "vitest";
import { INDEFINITE_DURATION, TurnDuration, TurnPhase } from "../duration/index.js";
import {
  ALL_ACTIVE_EFFECT_KINDS, AcBonusEffect, ActiveEffectBase, ActiveEffectKind,
  CustomActiveEffect, HiddenEffect, acBonus, customEffect, hiddenEffect,
} from "./index.js";

describe("ActiveEffect core primitives", () => {
  it("exports frozen ALL_ACTIVE_EFFECT_KINDS", () => {
    expect(Object.isFrozen(ALL_ACTIVE_EFFECT_KINDS)).toBe(true);
    expect(ALL_ACTIVE_EFFECT_KINDS).toEqual([
      ActiveEffectKind.AC_BONUS, ActiveEffectKind.AC_FORMULA, ActiveEffectKind.SPEED_MODIFIER,
      ActiveEffectKind.D20_MODIFIER, ActiveEffectKind.HIDDEN, ActiveEffectKind.COMPOSITE,
      ActiveEffectKind.CUSTOM,
    ]);
  });

  it("builds a frozen AcBonusEffect via fluent metadata methods", () => {
    const duration = new TurnDuration("wizard-1", TurnPhase.START);
    const effect = acBonus(5).withId("  shield ").withSource("  Shield ").withOrigin("  wizard-1 ").withDuration(duration);
    expect(effect).toBeInstanceOf(AcBonusEffect);
    expect(effect).toBeInstanceOf(ActiveEffectBase);
    expect(Object.isFrozen(effect)).toBe(true);
    expect(effect).toEqual({
      kind: ActiveEffectKind.AC_BONUS, id: "shield", value: 5, source: "Shield", originId: "wizard-1", duration,
    });
  });

  it("defaults omitted duration to INDEFINITE_DURATION", () => {
    expect(acBonus(2).duration).toBe(INDEFINITE_DURATION);
  });

  it("omits optional id, source, and originId by default", () => {
    const effect = acBonus(2);
    expect(effect.id).toBeUndefined();
    expect(effect.source).toBeUndefined();
    expect(effect.originId).toBeUndefined();
  });

  it("allows zero and normalizes -0 on AcBonusEffect", () => {
    expect(Object.is(acBonus(-0).value, 0)).toBe(true);
  });

  it("allows negative integer values on AcBonusEffect", () => {
    expect(acBonus(-2).value).toBe(-2);
  });

  it("returns this from withId when id is unchanged (no-op identity)", () => { const e = acBonus(2).withId("s"); expect(e.withId("  s ")).toBe(e); });
  it("returns this from withSource when source is unchanged (no-op identity)", () => { const e = acBonus(2).withSource("Shield"); expect(e.withSource("  Shield ")).toBe(e); });
  it("returns this from withOrigin when originId is unchanged (no-op identity)", () => { const e = acBonus(2).withOrigin("w-1"); expect(e.withOrigin("  w-1 ")).toBe(e); });
  it("returns this from withDuration when duration is unchanged (no-op identity)", () => { const e = acBonus(2); expect(e.withDuration(INDEFINITE_DURATION)).toBe(e); });

  it("rejects non-integer AC bonus values", () => { expect(() => acBonus(1.5)).toThrow(RangeError); });
  it("rejects blank id on withId", () => { expect(() => acBonus(2).withId("   ")).toThrow(RangeError); });
  it("rejects blank source on withSource", () => { expect(() => acBonus(2).withSource("   ")).toThrow(RangeError); });
  it("rejects blank originId on withOrigin", () => { expect(() => acBonus(2).withOrigin("   ")).toThrow(RangeError); });

  it("builds a frozen HiddenEffect normalizing -0 stealthDc", () => {
    const effect = hiddenEffect(-0).withSource("Hide");
    expect(effect).toBeInstanceOf(HiddenEffect);
    expect(Object.isFrozen(effect)).toBe(true);
    expect(Object.is(effect.stealthDc, 0)).toBe(true);
  });

  it("rejects non-integer stealthDc on HiddenEffect", () => { expect(() => hiddenEffect(12.5)).toThrow(RangeError); });

  it("builds a frozen CustomActiveEffect with isolated deeply frozen data", () => {
    const nested = { active: true };
    const list = [1, 2];
    const effect = customEffect("  srd:mirror-image ").withData({ nested, list }).withSource("Mirror Image");
    nested.active = false;
    list.push(3);
    expect(effect).toBeInstanceOf(CustomActiveEffect);
    expect(effect.effectId).toBe("srd:mirror-image");
    expect(effect.data).toEqual({ nested: { active: true }, list: [1, 2] });
    expect(Object.isFrozen(effect.data)).toBe(true);
    expect(Object.isFrozen(effect.data?.["nested"])).toBe(true);
    expect(Object.isFrozen(effect.data?.["list"])).toBe(true);
  });

  it("preserves absent data when chaining metadata on CustomActiveEffect", () => {
    expect(customEffect("srd:blink").withSource("Blink").data).toBeUndefined();
  });

  it("clears data via withoutData", () => {
    expect(customEffect("srd:blink").withData({ active: true }).withoutData().data).toBeUndefined();
  });

  it("returns this from withoutData when data is already absent (no-op identity)", () => {
    const bare = customEffect("srd:blink");
    expect(bare.withoutData()).toBe(bare);
  });

  it("rejects blank effectId on CustomActiveEffect", () => { expect(() => customEffect("   ")).toThrow(RangeError); });

  it("treats identical AcBonusEffects as equal", () => { expect(acBonus(5).withSource("Shield").equals(acBonus(5).withSource("Shield"))).toBe(true); });
  it("treats AcBonusEffects with different values as unequal", () => { expect(acBonus(5).equals(acBonus(2))).toBe(false); });
  it("treats identical HiddenEffects as equal", () => { expect(hiddenEffect(15).equals(hiddenEffect(15))).toBe(true); });
  it("treats HiddenEffect and AcBonusEffect as unequal", () => { expect(hiddenEffect(15).equals(acBonus(15))).toBe(false); });
  it("treats CustomActiveEffects with equal data as equal", () => { expect(customEffect("a").withData({ x: 1 }).equals(customEffect("a").withData({ x: 1 }))).toBe(true); });
  it("treats CustomActiveEffects with different data as unequal", () => { expect(customEffect("a").withData({ x: 1 }).equals(customEffect("a").withData({ x: 2 }))).toBe(false); });

  it("round-trips AcBonusEffect through JSON and constructor", () => {
    const original = acBonus(5).withSource("Shield").withDuration(new TurnDuration("w-1", TurnPhase.START));
    const restored = new AcBonusEffect(JSON.parse(JSON.stringify(original)));
    expect(restored).toEqual(original);
    expect(restored.duration).toBeInstanceOf(TurnDuration);
  });

  it("round-trips HiddenEffect through JSON and constructor", () => {
    const original = hiddenEffect(18).withSource("Hide");
    expect(new HiddenEffect(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("round-trips CustomActiveEffect through JSON and constructor", () => {
    const original = customEffect("srd:blink").withData({ active: true });
    expect(new CustomActiveEffect(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });
});
