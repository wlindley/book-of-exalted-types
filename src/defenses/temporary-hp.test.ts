import { describe, expect, it } from "vitest";
import {
  BeforeTemporaryHpEvent,
  DefenseResolver,
  TemporaryHpResolution,
  TemporaryHpResolvedEvent,
  hitPoints,
} from "./index.js";

describe("DefenseResolver.resolveTemporaryHp", () => {
  it("defaults to keep-higher, allows replace option and beforeTemporaryHp replace/keep decisions, and never revives from 0 HP", async () => {
    const resolver = new DefenseResolver<{ readonly rider?: boolean }>();
    const observed: boolean[] = [];
    resolver.register({
      temporaryHpResolved: async (event) => {
        expect(event).toBeInstanceOf(TemporaryHpResolvedEvent);
        observed.push(event.outcome.replaced);
      },
    });

    const atZero = hitPoints(20, { current: 0, temporary: 10 });
    expect((await resolver.resolveTemporaryHp({ hitPoints: atZero }, 0)).next).toBe(atZero);

    const kept = await resolver.resolveTemporaryHp({ hitPoints: atZero }, 6);
    expect(kept).toBeInstanceOf(TemporaryHpResolution);
    expect(Object.isFrozen(kept)).toBe(true);
    expect(kept.replaced).toBe(false);
    expect(kept.next).toBe(atZero);

    const higher = await resolver.resolveTemporaryHp({ hitPoints: atZero }, 15);
    expect(higher.replaced).toBe(true);
    expect(higher.next.temporary).toBe(15);
    expect(higher.next.current).toBe(0);

    const forced = await resolver.resolveTemporaryHp({ hitPoints: atZero }, 5, { replace: true });
    expect(forced.replaced).toBe(true);
    expect(forced.next.temporary).toBe(5);

    const interceptedReplace = await resolver.resolveTemporaryHp({ hitPoints: atZero }, 5, {
      context: { rider: true },
      interceptors: [
        {
          beforeTemporaryHp: async (event) => {
            expect(event).toBeInstanceOf(BeforeTemporaryHpEvent);
            return event.context.rider ? event.replace("Armor of Agathys").replace() : event.keep();
          },
        },
      ],
    });
    expect(interceptedReplace.replaced).toBe(true);
    expect(interceptedReplace.next.temporary).toBe(5);

    const interceptedKeep = await resolver.resolveTemporaryHp({ hitPoints: atZero }, 15, {
      interceptors: [{ beforeTemporaryHp: (e) => e.withAmount(12).keep() }],
    });
    expect(interceptedKeep.replaced).toBe(false);
    expect(interceptedKeep.next).toBe(atZero);
    expect(observed).toEqual([false, false, true, true, true, false]);

    await expect(resolver.resolveTemporaryHp({ hitPoints: atZero }, -1)).rejects.toThrow(RangeError);
    await expect(
      resolver.resolveTemporaryHp({ hitPoints: atZero }, 5, {
        interceptors: [{ beforeTemporaryHp: (e) => e.withAmount(-1) }],
      }),
    ).rejects.toThrow(RangeError);
  });
});
