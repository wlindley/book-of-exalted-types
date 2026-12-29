import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageType, damage } from "../damage/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  BeforeDamageEvent,
  BeforeDefensesEvent,
  DamageResolvedEvent,
  DefenseResolver,
  HitPointDamageEffect,
  damageDefenses,
  hitPoints,
} from "./index.js";

function hit(amount: number, type: DamageType = DamageType.FIRE) {
  return damage(dice().plus(amount), type).roll(sequenceRng([]));
}

describe("DefenseResolver damage interceptors", () => {
  it("runs beforeDefenses in priority order to modify defenses, multiplier, adjustment, and damage", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const order: string[] = [];
    const unsub = resolver.register({
      priority: 10,
      beforeDefenses: async (event) => {
        expect(event).toBeInstanceOf(BeforeDefensesEvent);
        order.push("high");
        return event
          .withDefenses(event.defenses.withResistance(DamageType.FIRE, { source: "Absorb Elements" }))
          .withMultiplier(event.multiplier * 0.5);
      },
    });
    resolver.register({
      priority: 1,
      beforeDefenses: (event) => {
        order.push("low");
        return event.withAdjustment(event.adjustment - 1).withDamage(hit(24, DamageType.FIRE));
      },
    });

    const res = await resolver.resolveDamage(
      { hitPoints: hitPoints(30), damageDefenses: damageDefenses() },
      hit(10, DamageType.FIRE),
      { context: { actorId: "wizard" } },
    );
    expect(order).toEqual(["high", "low"]);
    expect(res.defended.total).toBe(5);
    expect(res.next.current).toBe(25);

    unsub();
    const afterUnsub = await resolver.resolveDamage({ hitPoints: hitPoints(30) }, hit(10, DamageType.FIRE), {
      context: { actorId: "wizard" },
    });
    expect(afterUnsub.defended.total).toBe(23);
  });

  it("allows beforeDamage to reduce or zero post-defense damage", async () => {
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, hit(15), {
      interceptors: [
        {
          beforeDamage: (event) => {
            expect(event).toBeInstanceOf(BeforeDamageEvent);
            expect(event.amount).toBe(15);
            return event.withAmount(0);
          },
        },
      ],
    });
    expect(res.defended.total).toBe(15);
    expect(res.damage).toBe(0);
    expect(res.effect).toBe(HitPointDamageEffect.NONE);
    expect(res.next.current).toBe(10);
  });

  it("awaits damageResolved observers sequentially and rejects invalid interceptor inputs", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const observed: number[] = [];
    const res = await resolver.resolveDamage({ hitPoints: hitPoints(20) }, hit(7), {
      context: { actorId: "cleric" },
      interceptors: [
        {
          damageResolved: async (event) => {
            expect(event).toBeInstanceOf(DamageResolvedEvent);
            expect(event.context).toEqual({ actorId: "cleric" });
            observed.push(event.outcome.damage);
          },
        },
      ],
    });
    expect(observed).toEqual([7]);
    expect(res.next.current).toBe(13);

    await expect(
      resolver.resolveDamage({ hitPoints: hitPoints(10) }, hit(5), {
        context: { actorId: "x" },
        interceptors: [{ beforeDefenses: (e) => e.withMultiplier(-1) }],
      }),
    ).rejects.toThrow(RangeError);
    await expect(
      resolver.resolveDamage({ hitPoints: hitPoints(10) }, hit(5), {
        context: { actorId: "x" },
        interceptors: [{ beforeDamage: (e) => e.withAmount(-1) }],
      }),
    ).rejects.toThrow(RangeError);
  });
});
