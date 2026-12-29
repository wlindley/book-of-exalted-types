import { describe, expect, it } from "vitest";
import { DamageType } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  DamageResolution,
  DefenseResolver,
  HitPointDamageEffect,
  HitPoints,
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
