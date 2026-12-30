import { describe, expect, it } from "vitest";
import { DamageType } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  DefenseResolver,
  HitPointDamageEffect,
  HitPoints,
  ZeroHpRule,
  hitPoints,
} from "./index.js";

describe("0 HP rules, Knocking Out, and Massive Damage", () => {
  it("applies INSTANT_DEATH when a target with ZeroHpRule.INSTANT_DEATH drops to 0 HP", async () => {
    const goblin = hitPoints(7, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: goblin }, flatDamage(7, DamageType.SLASHING));
    expect(res.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
    expect(res.next.current).toBe(0);
  });

  it("allows per-call zeroHpRule to override HitPoints.zeroHpRule without mutating next.zeroHpRule", async () => {
    const goblin = hitPoints(7, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: goblin },
      flatDamage(7, DamageType.SLASHING),
      { zeroHpRule: ZeroHpRule.DEATH_SAVES },
    );
    expect(res.effect).toBe(HitPointDamageEffect.DROPPED_TO_ZERO);
    expect(res.next.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
  });

  it("triggers INSTANT_DEATH on Massive Damage from positive HP when overflow >= max", async () => {
    const pc = hitPoints(12, { current: 6 });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: pc }, flatDamage(18, DamageType.SLASHING));
    expect(res.overflow).toBe(12);
    expect(res.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
  });

  it("triggers INSTANT_DEATH on Massive Damage at 0 HP after Temporary HP absorption", async () => {
    const atZero = hitPoints(12, { current: 0, temporary: 5 });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: atZero }, flatDamage(17, DamageType.SLASHING));
    expect(res.temporaryAbsorbed).toBe(5);
    expect(res.overflow).toBe(12);
    expect(res.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
  });

  it("reports DAMAGED_AT_ZERO for non-massive damage taken while already at 0 HP", async () => {
    const atZero = hitPoints(12, { current: 0 });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: atZero }, flatDamage(5, DamageType.SLASHING));
    expect(res.effect).toBe(HitPointDamageEffect.DAMAGED_AT_ZERO);
  });

  it("leaves target at 1 HP with overflow 0 and suppresses Massive Damage when knockOut is true", async () => {
    const pc = hitPoints(12, { current: 6 });
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: pc },
      flatDamage(25, DamageType.SLASHING),
      { knockOut: true },
    );
    expect(res.effect).toBe(HitPointDamageEffect.KNOCKED_OUT);
    expect(res.next.current).toBe(1);
    expect(res.hitPointsLost).toBe(5);
    expect(res.overflow).toBe(0);
  });

  it("reports KNOCKED_OUT with 0 hitPointsLost when knocking out a target already at 1 HP", async () => {
    const pc = hitPoints(12, { current: 1 });
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: pc },
      flatDamage(5, DamageType.SLASHING),
      { knockOut: true },
    );
    expect(res.effect).toBe(HitPointDamageEffect.KNOCKED_OUT);
    expect(res.next.current).toBe(1);
    expect(res.hitPointsLost).toBe(0);
    expect(res.overflow).toBe(0);
  });

  it("ignores knockOut when damage does not drop the target to 0 HP", async () => {
    const pc = hitPoints(12, { current: 6 });
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: pc },
      flatDamage(3, DamageType.SLASHING),
      { knockOut: true },
    );
    expect(res.effect).toBe(HitPointDamageEffect.DAMAGED);
    expect(res.next.current).toBe(3);
  });

  it("ignores knockOut when the target is already at 0 HP", async () => {
    const atZero = hitPoints(12, { current: 0 });
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: atZero },
      flatDamage(3, DamageType.SLASHING),
      { knockOut: true },
    );
    expect(res.effect).toBe(HitPointDamageEffect.DAMAGED_AT_ZERO);
    expect(res.next.current).toBe(0);
  });
});

describe("HitPoints max-reduction and temporary HP helpers", () => {
  it("reduces max HP by an amount and clamps current HP while preserving temporary HP", () => {
    const drained = hitPoints(20, { temporary: 5 }).reduceMaxBy(8);
    expect(drained.max).toBe(12);
    expect(drained.current).toBe(12);
    expect(drained.temporary).toBe(5);
  });

  it("respects the optional minMax floor in reduceMaxBy without raising max", () => {
    const harmed = hitPoints(20).reduceMaxBy(30, { minMax: 1 });
    expect(harmed.max).toBe(1);
    expect(harmed.current).toBe(1);
    expect(harmed.reduceMaxBy(5, { minMax: 5 })).toBe(harmed);
  });

  it("clamps max HP to 0 when reduceMaxBy exceeds current max", () => {
    const drained = hitPoints(20).reduceMaxBy(8).reduceMaxBy(50);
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

  it("treats restoreMaxBy(0) and restoreFullMax() at full max as no-ops returning the same frozen instance", () => {
    const full = hitPoints(20);
    const drained = full.reduceMaxBy(8);
    expect(drained.restoreMaxBy(0)).toBe(drained);
    expect(full.restoreMaxBy(5)).toBe(full);
    expect(full.restoreFullMax()).toBe(full);
  });

  it("clears temporary HP and returns the same frozen instance when already 0", () => {
    const cleared = hitPoints(20, { temporary: 5 }).clearTemporary();
    expect(cleared.temporary).toBe(0);
    expect(cleared.clearTemporary()).toBe(cleared);
  });

  it("stores zeroHpRule passed to the HitPoints constructor", () => {
    const hp = new HitPoints({ baseMax: 10, zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    expect(hp.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
  });

  it("rejects negative amount in reduceMaxBy", () => {
    expect(() => hitPoints(20).reduceMaxBy(-1)).toThrow(RangeError);
  });

  it("rejects negative minMax in reduceMaxBy", () => {
    expect(() => hitPoints(20).reduceMaxBy(5, { minMax: -1 })).toThrow(RangeError);
  });

  it("rejects negative amount in restoreMaxBy", () => {
    expect(() => hitPoints(20).reduceMaxBy(8).restoreMaxBy(-1)).toThrow(RangeError);
  });
});
