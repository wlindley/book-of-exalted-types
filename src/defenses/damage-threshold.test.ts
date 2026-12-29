import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageType, damage } from "../damage/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  DamageDefenses,
  DefenseResolver,
  damageDefenses,
  hitPoints,
  objectDefenses,
} from "./index.js";

describe("Stage 1 multiplier/adjustment and DamageThreshold", () => {
  it("applies Stage 1 multiplier per bucket before flat reductions and Stage 2 Resistance", async () => {
    const defenses = damageDefenses()
      .minus(DamageType.FIRE, 2)
      .withResistance(DamageType.FIRE);
    const fireball = damage(dice().plus(27), DamageType.FIRE).roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(40), damageDefenses: defenses },
      fireball,
      { multiplier: 0.5, adjustment: 1 },
    );
    expect(res.defended.total).toBe(6);
  });

  it("blocks post-defense total strictly below Damage Threshold and passes total >= threshold", async () => {
    const wall = objectDefenses().withDamageThreshold(10, "Stone Wall");
    const blocked = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      damage(dice().plus(9), DamageType.BLUDGEONING).roll(sequenceRng([])),
    );
    expect(blocked.defended.preThresholdTotal).toBe(9);
    expect(blocked.defended.thresholdBlocked).toBe(true);
    expect(blocked.defended.total).toBe(0);
    expect(blocked.defended.totalOf(DamageType.BLUDGEONING)).toBe(0);
    expect(blocked.next.current).toBe(50);

    const passed = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      damage(dice().plus(6), DamageType.BLUDGEONING).plus(dice().plus(4), DamageType.FIRE).roll(sequenceRng([])),
    );
    expect(passed.defended.preThresholdTotal).toBe(10);
    expect(passed.defended.thresholdBlocked).toBe(false);
    expect(passed.defended.total).toBe(10);
    expect(passed.next.current).toBe(40);
  });

  it("does not report thresholdBlocked when Immunity reduces damage to 0", async () => {
    const wall = objectDefenses().withDamageThreshold(10, "Stone Wall");
    const immune = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      damage(dice().plus(8), DamageType.POISON).roll(sequenceRng([])),
    );
    expect(immune.defended.preThresholdTotal).toBe(0);
    expect(immune.defended.thresholdBlocked).toBe(false);
    expect(immune.defended.total).toBe(0);
  });

  it("supports sourceless damageThreshold, withoutDamageThreshold(), and no-op when unset", () => {
    const withThreshold = new DamageDefenses({ damageThreshold: { value: 12 } });
    expect(withThreshold.damageThreshold).toEqual({ value: 12 });
    expect(withThreshold.withoutDamageThreshold().damageThreshold).toBeUndefined();
    expect(damageDefenses().withoutDamageThreshold()).toBe(damageDefenses());
  });

  it("rejects invalid damageThreshold, multiplier, and adjustment values", async () => {
    expect(() => damageDefenses().withDamageThreshold(0)).toThrow(RangeError);
    expect(() => damageDefenses().withDamageThreshold(1.5)).toThrow(RangeError);
    const hit = damage(dice().plus(5), DamageType.FIRE).roll(sequenceRng([]));
    await expect(new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, hit, { multiplier: -1 })).rejects.toThrow(RangeError);
    await expect(new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, hit, { multiplier: Number.NaN })).rejects.toThrow(RangeError);
    await expect(new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, hit, { adjustment: 1.5 })).rejects.toThrow(RangeError);
  });
});
