import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageType, damage } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  DamageDefenses,
  DefenseResolver,
  damageDefenses,
  hitPoints,
  objectDefenses,
} from "./index.js";

describe("DamageThreshold", () => {
  it("blocks post-defense total strictly below Damage Threshold", async () => {
    const wall = objectDefenses().withDamageThreshold(10, "Stone Wall");
    const blocked = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      flatDamage(9, DamageType.BLUDGEONING),
    );
    expect(blocked.defended.preThresholdTotal).toBe(9);
    expect(blocked.defended.thresholdBlocked).toBe(true);
    expect(blocked.defended.total).toBe(0);
    expect(blocked.defended.totalOf(DamageType.BLUDGEONING)).toBe(0);
    expect(blocked.next.current).toBe(50);
  });

  it("passes post-defense total equal to Damage Threshold", async () => {
    const wall = objectDefenses().withDamageThreshold(10, "Stone Wall");
    const passed = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      damage(dice().plus(6), DamageType.BLUDGEONING).plus(dice().plus(4), DamageType.FIRE).roll(sequenceRng([])),
    );
    expect(passed.defended.preThresholdTotal).toBe(10);
    expect(passed.defended.thresholdBlocked).toBe(false);
    expect(passed.defended.total).toBe(10);
    expect(passed.next.current).toBe(40);
  });

  it("passes post-defense total above Damage Threshold", async () => {
    const wall = objectDefenses().withDamageThreshold(10, "Stone Wall");
    const passed = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      flatDamage(12, DamageType.BLUDGEONING),
    );
    expect(passed.defended.preThresholdTotal).toBe(12);
    expect(passed.defended.thresholdBlocked).toBe(false);
    expect(passed.defended.total).toBe(12);
    expect(passed.next.current).toBe(38);
  });

  it("does not report thresholdBlocked when Immunity reduces damage to 0", async () => {
    const wall = objectDefenses().withDamageThreshold(10, "Stone Wall");
    const immune = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      flatDamage(8, DamageType.POISON),
    );
    expect(immune.defended.preThresholdTotal).toBe(0);
    expect(immune.defended.thresholdBlocked).toBe(false);
    expect(immune.defended.total).toBe(0);
  });

  it("preserves damageThreshold in DefendedDamage JSON serialization", async () => {
    const wall = objectDefenses().withDamageThreshold(15, "Stone Wall");
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      flatDamage(12, DamageType.BLUDGEONING),
    );
    expect(res.defended.damageThreshold).toEqual({ value: 15, source: "Stone Wall" });
    expect(JSON.parse(JSON.stringify(res.defended)).damageThreshold).toEqual({ value: 15, source: "Stone Wall" });
  });

  it("supports sourceless damageThreshold and clearing it with withoutDamageThreshold()", () => {
    const withThreshold = new DamageDefenses({ damageThreshold: { value: 12 } });
    expect(withThreshold.damageThreshold).toEqual({ value: 12 });
    expect(withThreshold.withoutDamageThreshold().damageThreshold).toBeUndefined();
  });

  it("returns the same instance when withDamageThreshold receives the current value and source", () => {
    const wall = objectDefenses().withDamageThreshold(15, "Stone Wall");
    expect(wall.withDamageThreshold(15, "Stone Wall")).toBe(wall);
  });

  it("treats withoutDamageThreshold() as a no-op returning the same frozen instance when unset", () => {
    const base = damageDefenses();
    expect(base.withoutDamageThreshold()).toBe(base);
  });

  it.each([0, -5, 1.5])("rejects invalid damageThreshold %s", (bad) => {
    expect(() => damageDefenses().withDamageThreshold(bad)).toThrow(RangeError);
  });
});
