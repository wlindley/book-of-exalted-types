import { describe, expect, it } from "vitest";
import {
  BeforeTemporaryHpEvent,
  DefenseResolver,
  TemporaryHpResolution,
  TemporaryHpResolvedEvent,
  hitPoints,
} from "./index.js";

describe("DefenseResolver.resolveTemporaryHp", () => {
  it("treats zero incoming temporary HP as a keep no-op returning the same HitPoints instance", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 0);
    expect(res).toBeInstanceOf(TemporaryHpResolution);
    expect(Object.isFrozen(res)).toBe(true);
    expect(res.replaced).toBe(false);
    expect(res.next).toBe(hp);
  });

  it("keeps existing temporary HP by default when incoming is lower or equal", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const lower = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 6);
    expect(lower.replaced).toBe(false);
    expect(lower.next).toBe(hp);

    const equal = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 10);
    expect(equal.replaced).toBe(false);
    expect(equal.next).toBe(hp);
  });

  it("replaces temporary HP when incoming is higher without reviving from 0 HP", async () => {
    const atZero = hitPoints(20, { current: 0, temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: atZero }, 15);
    expect(res.replaced).toBe(true);
    expect(res.next.temporary).toBe(15);
    expect(res.next.current).toBe(0);
  });

  it("replaces lower temporary HP when replace option is true", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 5, { replace: true });
    expect(res.replaced).toBe(true);
    expect(res.next.temporary).toBe(5);
  });

  it("allows beforeTemporaryHp to choose replace, keep, or adjust amount", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const replaced = await new DefenseResolver<{ readonly rider: boolean }>().resolveTemporaryHp(
      { hitPoints: hp },
      5,
      {
        context: { rider: true },
        interceptors: [
          {
            beforeTemporaryHp: async (event) => {
              expect(event).toBeInstanceOf(BeforeTemporaryHpEvent);
              return event.replace("Armor of Agathys").replace();
            },
          },
        ],
      },
    );
    expect(replaced.replaced).toBe(true);
    expect(replaced.next.temporary).toBe(5);

    const boosted = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 6, {
      interceptors: [{ beforeTemporaryHp: (e) => e.withAmount(15, "Empowered") }],
    });
    expect(boosted.replaced).toBe(true);
    expect(boosted.next.temporary).toBe(15);

    const kept = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 15, {
      interceptors: [{ beforeTemporaryHp: (e) => e.withAmount(5).keep("Keep existing").keep() }],
    });
    expect(kept.replaced).toBe(false);
    expect(kept.next).toBe(hp);

    const zeroed = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 15, {
      interceptors: [{ beforeTemporaryHp: (e) => e.withAmount(0) }],
    });
    expect(zeroed.replaced).toBe(false);
    expect(zeroed.next).toBe(hp);
  });

  it("awaits temporaryHpResolved observers and serializes TemporaryHpResolution cleanly to JSON", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const observed: boolean[] = [];
    resolver.register({
      temporaryHpResolved: async (event) => {
        expect(event).toBeInstanceOf(TemporaryHpResolvedEvent);
        observed.push(event.outcome.replaced);
      },
    });
    const res = await resolver.resolveTemporaryHp({ hitPoints: hitPoints(10) }, 5, {
      context: { actorId: "warlock" },
    });
    expect(observed).toEqual([true]);
    expect(JSON.parse(JSON.stringify(res))).toEqual({
      previous: { baseMax: 10, maxReduction: 0, current: 10, temporary: 0, zeroHpRule: "death-saves" },
      next: { baseMax: 10, maxReduction: 0, current: 10, temporary: 5, zeroHpRule: "death-saves" },
      amount: 5,
      replaced: true,
      context: { actorId: "warlock" },
    });
  });

  it("rejects negative temporary HP amount directly and via beforeTemporaryHp", async () => {
    const hp = hitPoints(20);
    await expect(new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, -1)).rejects.toThrow(RangeError);
    await expect(
      new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 5, {
        interceptors: [{ beforeTemporaryHp: (e) => e.withAmount(-1) }],
      }),
    ).rejects.toThrow(RangeError);
  });
});
