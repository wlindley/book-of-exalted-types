import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageType, damage } from "../damage/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  DefenseResolver,
  HitPointDamageEffect,
  HitPoints,
  ZeroHpRule,
  hitPoints,
} from "./index.js";

function flat(amount: number) {
  return damage(dice().plus(amount), DamageType.SLASHING).roll(sequenceRng([]));
}

describe("0 HP rules, Knocking Out, Massive Damage, and HP-max helpers", () => {
  it("applies INSTANT_DEATH for monsters at 0 HP and allows per-call DEATH_SAVES override", async () => {
    const goblin = hitPoints(7, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    const dead = await new DefenseResolver().resolveDamage({ hitPoints: goblin }, flat(7));
    expect(dead.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
    expect(dead.next.current).toBe(0);

    const spared = await new DefenseResolver().resolveDamage({ hitPoints: goblin }, flat(7), {
      zeroHpRule: ZeroHpRule.DEATH_SAVES,
    });
    expect(spared.effect).toBe(HitPointDamageEffect.DROPPED_TO_ZERO);
    expect(spared.next.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
  });

  it("triggers INSTANT_DEATH on Massive Damage when overflow >= max (from > 0 HP or at 0 HP)", async () => {
    const pc = hitPoints(12, { current: 6 });
    const massive = await new DefenseResolver().resolveDamage({ hitPoints: pc }, flat(18));
    expect(massive.overflow).toBe(12);
    expect(massive.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);

    const atZero = hitPoints(12, { current: 0, temporary: 5 });
    const massiveAtZero = await new DefenseResolver().resolveDamage({ hitPoints: atZero }, flat(17));
    expect(massiveAtZero.temporaryAbsorbed).toBe(5);
    expect(massiveAtZero.overflow).toBe(12);
    expect(massiveAtZero.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);

    const nonMassiveAtZero = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(12, { current: 0 }) }, flat(5));
    expect(nonMassiveAtZero.effect).toBe(HitPointDamageEffect.DAMAGED_AT_ZERO);
  });

  it("handles Knocking Out (leaves at 1 HP with overflow 0, suppresses massive damage, ignores at 0 HP or non-lethal hit)", async () => {
    const resolver = new DefenseResolver();
    const pc = hitPoints(12, { current: 6 });
    const ko = await resolver.resolveDamage({ hitPoints: pc }, flat(25), { knockOut: true });
    expect(ko.effect).toBe(HitPointDamageEffect.KNOCKED_OUT);
    expect(ko.next.current).toBe(1);
    expect(ko.hitPointsLost).toBe(5);
    expect(ko.overflow).toBe(0);

    const fromOne = await resolver.resolveDamage({ hitPoints: hitPoints(12, { current: 1 }) }, flat(5), { knockOut: true });
    expect(fromOne.effect).toBe(HitPointDamageEffect.KNOCKED_OUT);
    expect(fromOne.next.current).toBe(1);
    expect(fromOne.hitPointsLost).toBe(0);
    expect(fromOne.overflow).toBe(0);

    const notLethal = await resolver.resolveDamage({ hitPoints: pc }, flat(3), { knockOut: true });
    expect(notLethal.effect).toBe(HitPointDamageEffect.DAMAGED);
    expect(notLethal.next.current).toBe(3);

    const alreadyZero = await resolver.resolveDamage({ hitPoints: hitPoints(12, { current: 0 }) }, flat(3), { knockOut: true });
    expect(alreadyZero.effect).toBe(HitPointDamageEffect.DAMAGED_AT_ZERO);
    expect(alreadyZero.next.current).toBe(0);
  });

  it("reduces and restores HP maximum and clears Temporary HP immutably", () => {
    const base = hitPoints(20, { temporary: 5 });
    expect(base.reduceMax(0)).toBe(base);
    expect(base.restoreMax()).toBe(base);

    const drained = base.reduceMax(8);
    expect(drained.max).toBe(12);
    expect(drained.current).toBe(12);
    expect(drained.temporary).toBe(5);

    const harmed = base.reduceMax(30, { minMax: 1 });
    expect(harmed.max).toBe(1);
    expect(harmed.current).toBe(1);
    expect(harmed.reduceMax(5, { minMax: 5 })).toBe(harmed);

    const toZero = drained.reduceMax(50);
    expect(toZero.max).toBe(0);
    expect(toZero.maxReduction).toBe(20);
    expect(toZero.current).toBe(0);

    expect(drained.restoreMax(0)).toBe(drained);
    expect(drained.restoreMax(3).max).toBe(15);
    expect(drained.restoreMax().max).toBe(20);
    expect(drained.restoreMax().current).toBe(12);

    const cleared = base.clearTemporary();
    expect(cleared.temporary).toBe(0);
    expect(cleared.clearTemporary()).toBe(cleared);

    expect(() => base.reduceMax(-1)).toThrow(RangeError);
    expect(() => base.reduceMax(5, { minMax: -1 })).toThrow(RangeError);
    expect(() => drained.restoreMax(-1)).toThrow(RangeError);
    expect(new HitPoints({ baseMax: 10, zeroHpRule: ZeroHpRule.INSTANT_DEATH }).zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
  });
});
