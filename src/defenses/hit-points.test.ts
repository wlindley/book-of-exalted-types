import { describe, expect, it } from "vitest";
import { DamageType } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  DamageResolution,
  DefenseResolver,
  HitPointDamageEffect,
  HitPoints,
  ZeroHpRule,
  hitPoints,
} from "./index.js";

describe("HitPoints and hitPoints()", () => {
  it("constructs a frozen HitPoints instance with defaults", () => {
    const hp = hitPoints(20);
    expect(hp).toBeInstanceOf(HitPoints);
    expect(Object.isFrozen(hp)).toBe(true);
    expect({ baseMax: hp.baseMax, maxReduction: hp.maxReduction, max: hp.max, current: hp.current, temporary: hp.temporary, bloodied: hp.bloodied }).toEqual({
      baseMax: 20, maxReduction: 0, max: 20, current: 20, temporary: 0, bloodied: false,
    });
  });

  it("supports custom current, temporary, and maxReduction", () => {
    const hp = new HitPoints({ baseMax: 20, maxReduction: 6, current: 7, temporary: 5 });
    expect(hp.max).toBe(14);
    expect(hp.current).toBe(7);
    expect(hp.temporary).toBe(5);
    expect(hp.bloodied).toBe(true);
  });

  it("computes bloodied at half max or fewer, ignoring temp HP and remaining true at 0 HP", () => {
    expect(hitPoints(11, { current: 6 }).bloodied).toBe(false);
    expect(hitPoints(11, { current: 5, temporary: 20 }).bloodied).toBe(true);
    expect(hitPoints(10, { current: 0 }).bloodied).toBe(true);
    expect(hitPoints(1, { current: 1 }).bloodied).toBe(false);
  });

  it("normalizes -0 numeric fields to positive 0", () => {
    const hp = new HitPoints({ baseMax: 10, maxReduction: -0, current: -0, temporary: -0 });
    expect(Object.is(hp.maxReduction, 0)).toBe(true);
    expect(Object.is(hp.current, 0)).toBe(true);
    expect(Object.is(hp.temporary, 0)).toBe(true);
  });

  it("round-trips HitPoints cleanly through JSON and its constructor", () => {
    const hp = new HitPoints({ baseMax: 24, maxReduction: 4, current: 15, temporary: 6 });
    const parsed = JSON.parse(JSON.stringify(hp));
    expect(parsed).toEqual({ baseMax: 24, maxReduction: 4, current: 15, temporary: 6, zeroHpRule: "death-saves" });
    expect(new HitPoints(parsed)).toEqual(hp);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])("rejects invalid baseMax %s", (bad) => {
    expect(() => hitPoints(bad)).toThrow(RangeError);
  });

  it.each([-1, 11, 1.5])("rejects out-of-range maxReduction %s", (bad) => {
    expect(() => new HitPoints({ baseMax: 10, maxReduction: bad })).toThrow(RangeError);
  });

  it.each([-1, 11, 1.5])("rejects out-of-range current %s", (bad) => {
    expect(() => hitPoints(10, { current: bad })).toThrow(RangeError);
  });

  it.each([-1, 1.5, Number.NaN])("rejects invalid temporary %s", (bad) => {
    expect(() => hitPoints(10, { temporary: bad })).toThrow(RangeError);
  });

  it("reduces max HP by an amount and clamps current HP while preserving temporary HP", () => {
    const drained = hitPoints(20, { temporary: 5 }).reduceMaxBy(8);
    expect(drained.max).toBe(12);
    expect(drained.current).toBe(12);
    expect(drained.temporary).toBe(5);
  });

  it("respects the optional floor in reduceMaxBy without raising max", () => {
    const harmed = hitPoints(20).reduceMaxBy(30, { floor: 1 });
    expect(harmed.max).toBe(1);
    expect(harmed.current).toBe(1);
    expect(harmed.reduceMaxBy(5, { floor: 5 })).toBe(harmed);
  });

  it("clamps max HP to 0 when reduceMaxBy exceeds current max", () => {
    const drained = hitPoints(20).reduceMaxBy(50);
    expect(drained.max).toBe(0);
    expect(drained.maxReduction).toBe(20);
    expect(drained.current).toBe(0);
  });

  it("treats reduceMaxBy(0) as a no-op returning the same frozen instance", () => {
    const hp = hitPoints(20);
    expect(hp.reduceMaxBy(0)).toBe(hp);
  });

  it("restores reduced max HP by an amount without changing current HP", () => {
    const drained = hitPoints(20).reduceMaxBy(8);
    const restored = drained.restoreMaxBy(3);
    expect(restored.max).toBe(15);
    expect(restored.current).toBe(12);
  });

  it("restores full baseMax with restoreFullMax without changing current HP", () => {
    const drained = hitPoints(20).reduceMaxBy(8);
    const restored = drained.restoreFullMax();
    expect(restored.max).toBe(20);
    expect(restored.current).toBe(12);
  });

  it("treats restoreMaxBy(0) as a no-op returning the same frozen instance", () => {
    const drained = hitPoints(20).reduceMaxBy(8);
    expect(drained.restoreMaxBy(0)).toBe(drained);
  });

  it("treats restoreMaxBy at full max as a no-op returning the same frozen instance", () => {
    const full = hitPoints(20);
    expect(full.restoreMaxBy(5)).toBe(full);
  });

  it("treats restoreFullMax at full max as a no-op returning the same frozen instance", () => {
    const full = hitPoints(20);
    expect(full.restoreFullMax()).toBe(full);
  });

  it("clears temporary HP to 0", () => {
    const cleared = hitPoints(20, { temporary: 5 }).clearTemporary();
    expect(cleared.temporary).toBe(0);
  });

  it("treats clearTemporary when already 0 as a no-op returning the same frozen instance", () => {
    const hp = hitPoints(20);
    expect(hp.clearTemporary()).toBe(hp);
  });

  it("stores zeroHpRule passed to hitPoints()", () => {
    const hp = hitPoints(10, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    expect(hp.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
  });

  it("rejects negative amount in reduceMaxBy", () => {
    expect(() => hitPoints(20).reduceMaxBy(-1)).toThrow(RangeError);
  });

  it("rejects negative floor in reduceMaxBy", () => {
    expect(() => hitPoints(20).reduceMaxBy(5, { floor: -1 })).toThrow(RangeError);
  });

  it("rejects negative amount in restoreMaxBy", () => {
    expect(() => hitPoints(20).reduceMaxBy(8).restoreMaxBy(-1)).toThrow(RangeError);
  });
});

describe("DefenseResolver.resolveDamage (basic HP & Temp HP)", () => {
  it("treats zero damage as a no-op with effect NONE", async () => {
    const hp = hitPoints(20, { temporary: 5 });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hp }, flatDamage(0, DamageType.SLASHING));
    expect(res).toBeInstanceOf(DamageResolution);
    expect(Object.isFrozen(res)).toBe(true);
    expect(res.previous).toBe(hp);
    expect(res.next).toBe(hp);
    expect(res.effect).toBe(HitPointDamageEffect.NONE);
  });

  it("absorbs damage with Temporary HP before reducing current HP", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const res = await resolver.resolveDamage({ hitPoints: hitPoints(40, { temporary: 6 }) }, flatDamage(27, DamageType.SLASHING), {
      context: { actorId: "fighter" },
    });
    expect(res.temporaryAbsorbed).toBe(6);
    expect(res.hitPointsLost).toBe(21);
    expect(res.overflow).toBe(0);
    expect(res.next.temporary).toBe(0);
    expect(res.next.current).toBe(19);
    expect(res.effect).toBe(HitPointDamageEffect.DAMAGED);
    expect(res.context).toEqual({ actorId: "fighter" });
  });

  it("reports DROPPED_TO_ZERO and tracks overflow when damage reaches 0 HP", async () => {
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(12, { current: 6 }) }, flatDamage(10, DamageType.SLASHING));
    expect(res.hitPointsLost).toBe(6);
    expect(res.overflow).toBe(4);
    expect(res.next.current).toBe(0);
    expect(res.effect).toBe(HitPointDamageEffect.DROPPED_TO_ZERO);
  });

  it("serializes DamageResolution cleanly to JSON", async () => {
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(4, DamageType.SLASHING));
    const json = JSON.parse(JSON.stringify(res));
    expect(json.previous).toEqual({ baseMax: 10, maxReduction: 0, current: 10, temporary: 0, zeroHpRule: "death-saves" });
    expect(json.next).toEqual({ baseMax: 10, maxReduction: 0, current: 6, temporary: 0, zeroHpRule: "death-saves" });
    expect(json.defended.components).toEqual([
      { type: "slashing", raw: 4, immune: false, resisted: false, vulnerable: false, final: 4 },
    ]);
    expect({ damage: json.damage, temporaryAbsorbed: json.temporaryAbsorbed, hitPointsLost: json.hitPointsLost, overflow: json.overflow, effect: json.effect }).toEqual({
      damage: 4, temporaryAbsorbed: 0, hitPointsLost: 4, overflow: 0, effect: "damaged",
    });
  });
});
