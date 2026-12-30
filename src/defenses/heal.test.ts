import { describe, expect, it } from "vitest";
import {
  BeforeHealEvent,
  DefenseResolver,
  HealResolution,
  HealResolvedEvent,
  hitPoints,
} from "./index.js";

describe("DefenseResolver.resolveHeal", () => {
  it("heals up to max HP while preserving temporary HP", async () => {
    const res = await new DefenseResolver().resolveHeal(
      { hitPoints: hitPoints(20, { current: 14, temporary: 3 }) },
      8,
    );
    expect(res).toBeInstanceOf(HealResolution);
    expect(Object.isFrozen(res)).toBe(true);
    expect(res.healed).toBe(6);
    expect(res.next.current).toBe(20);
    expect(res.next.temporary).toBe(3);
    expect(res.revived).toBe(false);
  });

  it("reports revived: true when healing brings a creature up from 0 HP", async () => {
    const res = await new DefenseResolver().resolveHeal({ hitPoints: hitPoints(20, { current: 0 }) }, 5);
    expect(res.healed).toBe(5);
    expect(res.next.current).toBe(5);
    expect(res.revived).toBe(true);
  });

  it("awaits healResolved observers with outcome and context", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const observed: number[] = [];
    resolver.register({
      healResolved: async (event) => {
        expect(event).toBeInstanceOf(HealResolvedEvent);
        expect(event.context).toEqual({ actorId: "fighter" });
        observed.push(event.outcome.healed);
      },
    });

    await resolver.resolveHeal({ hitPoints: hitPoints(20, { current: 14 }) }, 8, {
      context: { actorId: "fighter" },
    });
    expect(observed).toEqual([6]);
  });

  it("allows beforeHeal to block healing and returns the same HitPoints instance on 0 heal", async () => {
    const hp = hitPoints(20, { current: 10 });
    const res = await new DefenseResolver().resolveHeal({ hitPoints: hp }, 10, {
      interceptors: [
        {
          beforeHeal: (event) => {
            expect(event).toBeInstanceOf(BeforeHealEvent);
            return event.withAmount(0, "Chill Touch");
          },
        },
      ],
    });
    expect(res.healed).toBe(0);
    expect(res.next).toBe(hp);
  });

  it("allows beforeHeal to boost healing amount", async () => {
    const hp = hitPoints(20, { current: 10 });
    const res = await new DefenseResolver().resolveHeal({ hitPoints: hp }, 4, {
      interceptors: [{ beforeHeal: (event) => event.withAmount(event.amount + 2) }],
    });
    expect(res.healed).toBe(6);
    expect(res.next.current).toBe(16);
  });

  it("serializes HealResolution cleanly to JSON", async () => {
    const res = await new DefenseResolver<{ readonly actorId: string }>().resolveHeal(
      { hitPoints: hitPoints(20, { current: 10 }) },
      6,
      { context: { actorId: "cleric" } },
    );
    expect(JSON.parse(JSON.stringify(res))).toEqual({
      previous: { baseMax: 20, maxReduction: 0, current: 10, temporary: 0, zeroHpRule: "death-saves" },
      next: { baseMax: 20, maxReduction: 0, current: 16, temporary: 0, zeroHpRule: "death-saves" },
      amount: 6,
      healed: 6,
      revived: false,
      context: { actorId: "cleric" },
    });
  });

  it("rejects negative heal amount passed directly to resolveHeal", async () => {
    await expect(new DefenseResolver().resolveHeal({ hitPoints: hitPoints(20, { current: 10 }) }, -1)).rejects.toThrow(
      RangeError,
    );
  });

  it("rejects negative heal amount returned by beforeHeal.withAmount", async () => {
    await expect(
      new DefenseResolver().resolveHeal({ hitPoints: hitPoints(20, { current: 10 }) }, 5, {
        interceptors: [{ beforeHeal: (event) => event.withAmount(-1) }],
      }),
    ).rejects.toThrow(RangeError);
  });
});
