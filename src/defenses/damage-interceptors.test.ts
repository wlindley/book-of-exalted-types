import { describe, expect, it } from "vitest";
import { DamageType } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  BeforeDamageEvent,
  BeforeDefensesEvent,
  DamageResolvedEvent,
  DefenseResolver,
  HitPointDamageEffect,
  damageDefenses,
  hitPoints,
} from "./index.js";

describe("DefenseResolver damage interceptors", () => {
  it("runs beforeDefenses interceptors in descending priority order", async () => {
    const resolver = new DefenseResolver();
    const order: string[] = [];
    resolver.register({ priority: 1, beforeDefenses: () => { order.push("low"); } });
    resolver.register({ priority: 10, beforeDefenses: async () => { order.push("high"); } });

    await resolver.resolveDamage({ hitPoints: hitPoints(30) }, flatDamage(10, DamageType.FIRE));
    expect(order).toEqual(["high", "low"]);
  });

  it("stops invoking a registered interceptor after unsubscribing", async () => {
    const resolver = new DefenseResolver();
    const calls: string[] = [];
    const unsubscribe = resolver.register({ beforeDefenses: () => { calls.push("ran"); } });

    unsubscribe();
    await resolver.resolveDamage({ hitPoints: hitPoints(30) }, flatDamage(10, DamageType.FIRE));
    expect(calls).toEqual([]);
  });

  it("allows beforeDefenses to update defenses via withDefenses", async () => {
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(30), damageDefenses: damageDefenses() },
      flatDamage(10, DamageType.FIRE),
      {
        interceptors: [
          {
            beforeDefenses: (event) => {
              expect(event).toBeInstanceOf(BeforeDefensesEvent);
              return event.withDefenses(event.defenses.withResistance(DamageType.FIRE, { source: "Absorb Elements" }));
            },
          },
        ],
      },
    );
    expect(res.defended.total).toBe(5);
    expect(res.next.current).toBe(25);
  });

  it("allows beforeDefenses to update multiplier via withMultiplier", async () => {
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(30) },
      flatDamage(10, DamageType.FIRE),
      { interceptors: [{ beforeDefenses: (event) => event.withMultiplier(0.5) }] },
    );
    expect(res.defended.total).toBe(5);
    expect(res.next.current).toBe(25);
  });

  it("allows beforeDefenses to replace incoming damage via withDamage", async () => {
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(30) },
      flatDamage(10, DamageType.FIRE),
      { interceptors: [{ beforeDefenses: (event) => event.withDamage(flatDamage(4, DamageType.FIRE)) }] },
    );
    expect(res.defended.total).toBe(4);
    expect(res.next.current).toBe(26);
  });

  it("allows beforeDamage to reduce or zero post-defense damage", async () => {
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(15, DamageType.FIRE), {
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

  it("awaits damageResolved observers with outcome and context", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const observed: number[] = [];
    const res = await resolver.resolveDamage({ hitPoints: hitPoints(20) }, flatDamage(7, DamageType.FIRE), {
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
  });

  it("rejects negative multiplier in beforeDefenses.withMultiplier", async () => {
    await expect(
      new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(5, DamageType.FIRE), {
        interceptors: [{ beforeDefenses: (event) => event.withMultiplier(-1) }],
      }),
    ).rejects.toThrow(RangeError);
  });

  it("rejects negative amount in beforeDamage.withAmount", async () => {
    await expect(
      new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(5, DamageType.FIRE), {
        interceptors: [{ beforeDamage: (event) => event.withAmount(-1) }],
      }),
    ).rejects.toThrow(RangeError);
  });

  it("rejects negative multiplier before running beforeDefenses interceptors", async () => {
    let beforeDefensesCalled = false;
    await expect(
      new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(5, DamageType.FIRE), {
        multiplier: -1,
        interceptors: [{
          beforeDefenses: (event) => {
            beforeDefensesCalled = true;
            return event.withMultiplier(1);
          },
        }],
      }),
    ).rejects.toThrow(RangeError);
    expect(beforeDefensesCalled).toBe(false);
  });

  it("normalizes negative zero multiplier on BeforeDefensesEvent", async () => {
    let observedMultiplier: number | undefined;
    await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(5, DamageType.FIRE), {
      multiplier: -0,
      interceptors: [{
        beforeDefenses: (event) => {
          observedMultiplier = event.multiplier;
        },
      }],
    });
    expect(Object.is(observedMultiplier, 0)).toBe(true);
  });
});
