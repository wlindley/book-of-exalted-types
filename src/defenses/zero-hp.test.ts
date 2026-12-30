import { describe, expect, it } from "vitest";
import { DamageType } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  DefenseResolver,
  HitPointDamageEffect,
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
    const pc = hitPoints(12, { current: 6, zeroHpRule: ZeroHpRule.DEATH_SAVES });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: pc }, flatDamage(18, DamageType.SLASHING));
    expect(res.overflow).toBe(12);
    expect(res.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
  });

  it("triggers INSTANT_DEATH on Massive Damage at 0 HP after Temporary HP absorption", async () => {
    const atZero = hitPoints(12, { current: 0, temporary: 5, zeroHpRule: ZeroHpRule.DEATH_SAVES });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: atZero }, flatDamage(17, DamageType.SLASHING));
    expect(res.temporaryAbsorbed).toBe(5);
    expect(res.overflow).toBe(12);
    expect(res.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
  });

  it("reports DAMAGED_AT_ZERO for non-massive damage taken while already at 0 HP", async () => {
    const atZero = hitPoints(12, { current: 0, zeroHpRule: ZeroHpRule.DEATH_SAVES });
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
    const atZero = hitPoints(12, { current: 0, zeroHpRule: ZeroHpRule.DEATH_SAVES });
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: atZero },
      flatDamage(3, DamageType.SLASHING),
      { knockOut: true },
    );
    expect(res.effect).toBe(HitPointDamageEffect.DAMAGED_AT_ZERO);
    expect(res.next.current).toBe(0);
  });
});
