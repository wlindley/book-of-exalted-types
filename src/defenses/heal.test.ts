import { describe, expect, it } from "vitest";
import {
  BeforeHealEvent,
  DefenseResolver,
  HealResolution,
  HealResolvedEvent,
  hitPoints,
} from "./index.js";

describe("DefenseResolver.resolveHeal", () => {
  it("heals up to max without restoring temporary HP and reports revival from 0 HP", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const observed: number[] = [];
    resolver.register({
      healResolved: async (event) => {
        expect(event).toBeInstanceOf(HealResolvedEvent);
        observed.push(event.outcome.healed);
      },
    });

    const capped = await resolver.resolveHeal({ hitPoints: hitPoints(20, { current: 14, temporary: 3 }) }, 8, {
      context: { actorId: "fighter" },
    });
    expect(capped).toBeInstanceOf(HealResolution);
    expect(Object.isFrozen(capped)).toBe(true);
    expect(capped.healed).toBe(6);
    expect(capped.next.current).toBe(20);
    expect(capped.next.temporary).toBe(3);
    expect(capped.revived).toBe(false);

    const revived = await resolver.resolveHeal({ hitPoints: hitPoints(20, { current: 0 }) }, 5, {
      context: { actorId: "fighter" },
    });
    expect(revived.healed).toBe(5);
    expect(revived.next.current).toBe(5);
    expect(revived.revived).toBe(true);
    expect(observed).toEqual([6, 5]);
  });

  it("supports beforeHeal modification (e.g., Chill Touch blocking healing) and returns previous on 0 heal", async () => {
    const resolver = new DefenseResolver<{ readonly chilled?: boolean }>();
    const hp = hitPoints(20, { current: 10 });
    const blocked = await resolver.resolveHeal({ hitPoints: hp }, 10, {
      context: { chilled: true },
      interceptors: [
        {
          beforeHeal: (event) => {
            expect(event).toBeInstanceOf(BeforeHealEvent);
            return event.context.chilled ? event.withAmount(0, "Chill Touch") : event.withAmount(event.amount + 2);
          },
        },
      ],
    });
    expect(blocked.healed).toBe(0);
    expect(blocked.next).toBe(hp);

    const boosted = await resolver.resolveHeal({ hitPoints: hp }, 4, {
      context: { chilled: false },
      interceptors: [{ beforeHeal: (e) => e.withAmount(e.amount + 2) }],
    });
    expect(boosted.healed).toBe(6);

    await expect(resolver.resolveHeal({ hitPoints: hp }, -1, { context: {} })).rejects.toThrow(RangeError);
    await expect(
      resolver.resolveHeal({ hitPoints: hp }, 5, { context: {}, interceptors: [{ beforeHeal: (e) => e.withAmount(-1) }] }),
    ).rejects.toThrow(RangeError);
  });
});
