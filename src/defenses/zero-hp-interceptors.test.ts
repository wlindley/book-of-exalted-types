import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageType, damage } from "../damage/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  BeforeZeroHpEvent,
  DefenseResolver,
  HitPointDamageEffect,
  ZeroHpDecision,
  hitPoints,
} from "./index.js";

function hit(amount: number) {
  return damage(dice().plus(amount), DamageType.SLASHING).roll(sequenceRng([]));
}

describe("DefenseResolver beforeZeroHp interceptor", () => {
  it("supports leaveAt (Relentless Endurance / Death Ward) and knockOut decisions", async () => {
    const resolver = new DefenseResolver<{ readonly orc?: boolean; readonly melee?: boolean }>();
    resolver.register({
      beforeZeroHp: async (event) => {
        expect(event).toBeInstanceOf(BeforeZeroHpEvent);
        if (event.context.orc && !event.massiveDamage) {
          const decision = event.leaveAt(1, "Relentless Endurance");
          expect(decision).toBeInstanceOf(ZeroHpDecision);
          expect(decision.source).toBe("Relentless Endurance");
          return decision;
        }
        if (event.context.melee) return event.knockOut("Nonlethal strike");
      },
    });

    const orc = await resolver.resolveDamage({ hitPoints: hitPoints(12, { current: 5 }) }, hit(10), {
      context: { orc: true },
    });
    expect(orc.next.current).toBe(1);
    expect(orc.hitPointsLost).toBe(4);
    expect(orc.overflow).toBe(0);
    expect(orc.effect).toBe(HitPointDamageEffect.DAMAGED);

    const knocked = await resolver.resolveDamage({ hitPoints: hitPoints(12, { current: 5 }) }, hit(20), {
      context: { melee: true },
    });
    expect(knocked.next.current).toBe(1);
    expect(knocked.overflow).toBe(0);
    expect(knocked.effect).toBe(HitPointDamageEffect.KNOCKED_OUT);

    const massiveOrc = await resolver.resolveDamage({ hitPoints: hitPoints(12, { current: 5 }) }, hit(20), {
      context: { orc: true },
    });
    expect(massiveOrc.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
  });

  it("skips beforeZeroHp when damage is zeroed in beforeDamage or target is already at 0 HP", async () => {
    const resolver = new DefenseResolver();
    let called = false;
    await resolver.resolveDamage({ hitPoints: hitPoints(10) }, hit(15), {
      interceptors: [
        { beforeDamage: (e) => e.withAmount(0), beforeZeroHp: () => { called = true; } },
      ],
    });
    await resolver.resolveDamage({ hitPoints: hitPoints(10, { current: 0 }) }, hit(5), {
      interceptors: [{ beforeZeroHp: () => { called = true; } }],
    });
    expect(called).toBe(false);
  });

  it("validates leaveAt hitPoints range and ignores interceptors without beforeZeroHp", async () => {
    const resolver = new DefenseResolver();
    await expect(
      resolver.resolveDamage({ hitPoints: hitPoints(10) }, hit(15), {
        interceptors: [{ beforeDamage: (e) => e }, { beforeZeroHp: (e) => e.leaveAt(0) }],
      }),
    ).rejects.toThrow(RangeError);
    await expect(
      resolver.resolveDamage({ hitPoints: hitPoints(10) }, hit(15), {
        interceptors: [{ beforeZeroHp: (e) => e.leaveAt(11) }],
      }),
    ).rejects.toThrow(RangeError);
  });
});
