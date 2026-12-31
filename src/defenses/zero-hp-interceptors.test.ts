import { describe, expect, it } from "vitest";
import { DamageType } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  BeforeZeroHpEvent,
  DefenseResolver,
  HitPointDamageEffect,
  KnockOutZeroHpDecision,
  LeaveAtZeroHpDecision,
  hitPoints,
  type ZeroHpDecision,
} from "./index.js";

describe("DefenseResolver beforeZeroHp interceptor", () => {
  it("applies leaveAt decision to prevent dropping to 0 HP", async () => {
    const resolver = new DefenseResolver();
    const res = await resolver.resolveDamage({ hitPoints: hitPoints(12, { current: 5 }) }, flatDamage(10, DamageType.SLASHING), {
      interceptors: [
        {
          beforeZeroHp: async (event) => {
            expect(event).toBeInstanceOf(BeforeZeroHpEvent);
            const decision = event.leaveAt(1, "Relentless Endurance");
            expect(decision).toBeInstanceOf(LeaveAtZeroHpDecision);
            expect(decision.source).toBe("Relentless Endurance");
            return decision;
          },
        },
      ],
    });
    expect(res.next.current).toBe(1);
    expect(res.hitPointsLost).toBe(4);
    expect(res.overflow).toBe(0);
    expect(res.effect).toBe(HitPointDamageEffect.DAMAGED);
  });

  it("applies knockOut decision to leave target at 1 HP with KNOCKED_OUT effect", async () => {
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(12, { current: 5 }) },
      flatDamage(20, DamageType.SLASHING),
      { interceptors: [{ beforeZeroHp: (event) => event.knockOut("Nonlethal strike") }] },
    );
    expect(res.next.current).toBe(1);
    expect(res.overflow).toBe(0);
    expect(res.effect).toBe(HitPointDamageEffect.KNOCKED_OUT);
  });

  it("exposes massiveDamage and falls through to INSTANT_DEATH when interceptor declines", async () => {
    let sawMassive = false;
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(12, { current: 5 }) },
      flatDamage(20, DamageType.SLASHING),
      {
        interceptors: [
          {
            beforeZeroHp: (event) => {
              sawMassive = event.massiveDamage;
              return undefined;
            },
          },
        ],
      },
    );
    expect(sawMassive).toBe(true);
    expect(res.effect).toBe(HitPointDamageEffect.INSTANT_DEATH);
  });

  it("short-circuits beforeZeroHp on the first returned ZeroHpDecision", async () => {
    let secondCalled = false;
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(12, { current: 5 }) },
      flatDamage(10, DamageType.SLASHING),
      {
        interceptors: [
          { beforeZeroHp: (event) => event.leaveAt(2) },
          { beforeZeroHp: () => { secondCalled = true; } },
        ],
      },
    );
    expect(secondCalled).toBe(false);
    expect(res.next.current).toBe(2);
  });

  it("skips beforeZeroHp when damage is zeroed in beforeDamage", async () => {
    let called = false;
    await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(15, DamageType.SLASHING), {
      interceptors: [{ beforeDamage: (e) => e.withAmount(0), beforeZeroHp: () => { called = true; } }],
    });
    expect(called).toBe(false);
  });

  it("skips beforeZeroHp when target is already at 0 HP", async () => {
    let called = false;
    await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10, { current: 0 }) }, flatDamage(5, DamageType.SLASHING), {
      interceptors: [{ beforeZeroHp: () => { called = true; } }],
    });
    expect(called).toBe(false);
  });

  it("skips beforeZeroHp when knockOut option is true", async () => {
    let called = false;
    await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(15, DamageType.SLASHING), {
      knockOut: true,
      interceptors: [{ beforeZeroHp: () => { called = true; } }],
    });
    expect(called).toBe(false);
  });

  it("rejects leaveAt(0) below minimum of 1 HP", async () => {
    await expect(
      new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(15, DamageType.SLASHING), {
        interceptors: [{ beforeZeroHp: (e) => e.leaveAt(0) }],
      }),
    ).rejects.toThrow(RangeError);
  });

  it("rejects leaveAt exceeding target max HP", async () => {
    await expect(
      new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(15, DamageType.SLASHING), {
        interceptors: [{ beforeZeroHp: (e) => e.leaveAt(11) }],
      }),
    ).rejects.toThrow(RangeError);
  });

  it("omits hitPoints on a knockOut decision", async () => {
    let observedDecision: ZeroHpDecision | undefined;
    await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(15, DamageType.SLASHING), {
      interceptors: [{
        beforeZeroHp: (e) => {
          const decision = e.knockOut("Merciful Strike");
          observedDecision = decision;
          return decision;
        },
      }],
    });
    expect(observedDecision).toBeInstanceOf(KnockOutZeroHpDecision);
    expect(observedDecision?.kind).toBe("knock-out");
    expect(observedDecision?.source).toBe("Merciful Strike");
    expect("hitPoints" in (observedDecision as object)).toBe(false);
  });
});
