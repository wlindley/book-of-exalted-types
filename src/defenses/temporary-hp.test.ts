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

  it("keeps existing temporary HP by default when incoming is lower", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 6);
    expect(res.replaced).toBe(false);
    expect(res.next).toBe(hp);
  });

  it("keeps existing temporary HP by default when incoming is equal", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 10);
    expect(res.replaced).toBe(false);
    expect(res.next).toBe(hp);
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

  it("allows beforeTemporaryHp to choose replace over higher existing temporary HP", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver<{ readonly rider: boolean }>().resolveTemporaryHp(
      { hitPoints: hp },
      5,
      {
        context: { rider: true },
        interceptors: [
          {
            beforeTemporaryHp: async (event) => {
              expect(event).toBeInstanceOf(BeforeTemporaryHpEvent);
              const next = event.replace("Armor of Agathys");
              expect(next.source).toBe("Armor of Agathys");
              return next;
            },
          },
        ],
      },
    );
    expect(res.replaced).toBe(true);
    expect(res.next.temporary).toBe(5);
  });

  it("allows beforeTemporaryHp to boost incoming temporary HP via withAmount", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 6, {
      interceptors: [{ beforeTemporaryHp: (event) => event.withAmount(15, "Empowered") }],
    });
    expect(res.replaced).toBe(true);
    expect(res.next.temporary).toBe(15);
  });

  it("allows beforeTemporaryHp to keep existing temporary HP even when incoming is higher", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 15, {
      interceptors: [{ beforeTemporaryHp: (event) => event.keep() }],
    });
    expect(res.replaced).toBe(false);
    expect(res.next).toBe(hp);
  });

  it("keeps existing temporary HP when beforeTemporaryHp reduces incoming amount to 0", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 15, {
      interceptors: [{ beforeTemporaryHp: (event) => event.withAmount(0) }],
    });
    expect(res.replaced).toBe(false);
    expect(res.next).toBe(hp);
  });

  it("keeps existing temporary HP when beforeTemporaryHp lowers incoming amount below existing", async () => {
    const hp = hitPoints(20, { temporary: 10 });
    const res = await new DefenseResolver().resolveTemporaryHp({ hitPoints: hp }, 15, {
      interceptors: [{ beforeTemporaryHp: (event) => event.withAmount(5) }],
    });
    expect(res.replaced).toBe(false);
    expect(res.next).toBe(hp);
  });

  it("awaits temporaryHpResolved observers with outcome and context", async () => {
    const resolver = new DefenseResolver<{ readonly actorId: string }>();
    const observed: boolean[] = [];
    resolver.register({
      temporaryHpResolved: async (event) => {
        expect(event).toBeInstanceOf(TemporaryHpResolvedEvent);
        expect(event.context).toEqual({ actorId: "warlock" });
        observed.push(event.outcome.replaced);
      },
    });
    await resolver.resolveTemporaryHp({ hitPoints: hitPoints(10) }, 5, {
      context: { actorId: "warlock" },
    });
    expect(observed).toEqual([true]);
  });

  it("serializes TemporaryHpResolution cleanly to JSON", async () => {
    const res = await new DefenseResolver<{ readonly actorId: string }>().resolveTemporaryHp(
      { hitPoints: hitPoints(10) },
      5,
      { context: { actorId: "warlock" } },
    );
    expect(JSON.parse(JSON.stringify(res))).toEqual({
      previous: { baseMax: 10, maxReduction: 0, current: 10, temporary: 0, zeroHpRule: "death-saves" },
      next: { baseMax: 10, maxReduction: 0, current: 10, temporary: 5, zeroHpRule: "death-saves" },
      amount: 5,
      replaced: true,
      context: { actorId: "warlock" },
    });
  });

  it("rejects negative temporary HP amount passed directly to resolveTemporaryHp", async () => {
    await expect(new DefenseResolver().resolveTemporaryHp({ hitPoints: hitPoints(20) }, -1)).rejects.toThrow(RangeError);
  });

  it("rejects negative temporary HP amount returned by beforeTemporaryHp.withAmount", async () => {
    await expect(
      new DefenseResolver().resolveTemporaryHp({ hitPoints: hitPoints(20) }, 5, {
        interceptors: [{ beforeTemporaryHp: (event) => event.withAmount(-1) }],
      }),
    ).rejects.toThrow(RangeError);
  });
});
