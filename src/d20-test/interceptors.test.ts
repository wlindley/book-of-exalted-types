import { describe, expect, it } from "vitest";
import { D8 } from "../dice/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20TestResolver,
  RolledAfterRollEvent,
  RolledTargetOutcome,
  d20Test,
  type ShortCircuitDecision,
} from "./index.js";

describe("d20-test async interceptors end-to-end", () => {
  it("runs beforeRoll, afterRoll, and resolved on standalone tests", async () => {
    const phases: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([11, 18]));
    resolver.register({
      beforeRoll: async (event) => {
        phases.push("beforeRoll");
        expect(event.canShortCircuit).toBe(false);
        return event.test.plus(2, "Aura");
      },
      afterRoll: async (event) => {
        phases.push("afterRoll");
        if (event instanceof RolledAfterRollEvent) {
          return event.result.rerollDie(0, { rng: event.rng, source: "Heroic" });
        }
      },
      resolved: (event) => {
        phases.push(`resolved:${"total" in event.outcome ? event.outcome.total : -1}`);
      },
    });
    const result = await resolver.resolve(d20Test().plus(3));
    expect(result.total).toBe(23);
    expect(phases).toEqual(["beforeRoll", "afterRoll", "resolved:23"]);
  });

  it("orders interceptors by higher priority first, then registration order", async () => {
    const order: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([10]));
    resolver.register({ priority: 0, beforeRoll: () => { order.push("p0-a"); } });
    resolver.register({ priority: 10, beforeRoll: () => { order.push("p10"); } });
    resolver.register({ priority: 0, beforeRoll: () => { order.push("p0-b"); } });
    resolver.register({ priority: -5, beforeRoll: () => { order.push("p-5"); } });
    await resolver.resolve(d20Test(), {
      interceptors: [
        { priority: 10, beforeRoll: () => { order.push("call-p10"); } },
        { beforeRoll: () => { order.push("call-p0"); } },
      ],
    });
    expect(order).toEqual(["p10", "call-p10", "p0-a", "p0-b", "call-p0", "p-5"]);
  });

  it("supports idempotent unsubscribe", async () => {
    const calls: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([10, 12]));
    const unsub = resolver.register({ beforeRoll: () => { calls.push("ran"); } });
    await resolver.resolve(d20Test());
    unsub();
    unsub();
    await resolver.resolve(d20Test());
    expect(calls).toEqual(["ran"]);
  });

  it("snapshots interceptors per call so mid-flight unsubscribe does not affect the current resolution", async () => {
    const calls: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([10]));
    let unsubSecond: () => void = () => {};
    resolver.register({
      priority: 10,
      beforeRoll: async () => {
        calls.push("first");
        unsubSecond();
        await Promise.resolve();
      },
    });
    unsubSecond = resolver.register({
      priority: 5,
      beforeRoll: () => {
        calls.push("second");
      },
    });
    await resolver.resolve(d20Test());
    expect(calls).toEqual(["first", "second"]);
  });

  it("rejects NaN priority on register", () => {
    expect(() => new D20TestResolver().register({ priority: NaN })).toThrow(RangeError);
  });

  it("rejects Infinity priority on register", () => {
    expect(() => new D20TestResolver().register({ priority: Infinity })).toThrow(RangeError);
  });

  it("rejects non-finite priority in per-call options.interceptors", async () => {
    await expect(
      new D20TestResolver(sequenceRng([])).resolve(d20Test(), {
        interceptors: [{ priority: Number.NaN }],
      }),
    ).rejects.toThrow(RangeError);
  });

  it("narrows ContestBeforeRollEvent via event.canShortCircuit", async () => {
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(d20Test(), 15, {
      interceptors: [
        {
          beforeRoll: (event) => (event.canShortCircuit ? event.fail("Blinded") : undefined),
        },
      ],
    });
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(false);
  });

  it("rejects short-circuiting a standalone resolve in beforeRoll", async () => {
    let leaked: ShortCircuitDecision | undefined;
    const resolver = new D20TestResolver(sequenceRng([10]));
    await resolver.resolveAgainst(d20Test(), 10, {
      interceptors: [
        {
          beforeRoll: (event) => {
            if (event.canShortCircuit) {
              leaked = event.fail("Leaked");
              return leaked;
            }
          },
        },
      ],
    });
    await expect(
      resolver.resolve(d20Test(), {
        interceptors: [{ beforeRoll: () => leaked }],
      }),
    ).rejects.toThrow(TypeError);
  });

  it("rejects returning a ShortCircuitDecision in afterRoll for a rolled test", async () => {
    let leaked: ShortCircuitDecision | undefined;
    const resolver = new D20TestResolver(sequenceRng([10]));
    await resolver.resolveAgainst(d20Test(), 10, {
      interceptors: [
        {
          beforeRoll: (event) => {
            if (event.canShortCircuit) {
              leaked = event.fail("Leaked");
              return leaked;
            }
          },
        },
      ],
    });
    await expect(
      resolver.resolve(d20Test(), {
        interceptors: [{ afterRoll: () => leaked }],
      }),
    ).rejects.toThrow(TypeError);
  });

  it("rejects returning an OpposedTestOutcome from resolveAgainst afterEvaluate", async () => {
    const resolver = new D20TestResolver(sequenceRng([13, 13, 12]));
    const opposed = await resolver.resolveOpposed(d20Test(), d20Test());
    await expect(
      resolver.resolveAgainst(d20Test(), 10, {
        interceptors: [{ afterEvaluate: () => opposed }],
      }),
    ).rejects.toThrow(TypeError);
  });

  it("rejects unexpected non-undefined return value from beforeRoll", async () => {
    const resolver = new D20TestResolver(sequenceRng([10]));
    await expect(
      resolver.resolve(d20Test(), {
        interceptors: [{ beforeRoll: () => ({}) as never }],
      }),
    ).rejects.toThrow(TypeError);
  });

  it("rejects unexpected non-undefined return value from afterRoll", async () => {
    const resolver = new D20TestResolver(sequenceRng([10]));
    await expect(
      resolver.resolve(d20Test(), {
        interceptors: [{ afterRoll: () => ({}) as never }],
      }),
    ).rejects.toThrow(TypeError);
  });

  it("aborts without firing resolved if an interceptor throws", async () => {
    let resolvedFired = false;
    const resolver = new D20TestResolver(sequenceRng([10]));
    resolver.register({
      beforeRoll: () => {
        throw new Error("UI canceled");
      },
      resolved: () => {
        resolvedFired = true;
      },
    });
    await expect(resolver.resolve(d20Test())).rejects.toThrow("UI canceled");
    expect(resolvedFired).toBe(false);
  });

  it("runs all 4 phases and supports async Bardic Inspiration in afterEvaluate", async () => {
    const resolver = new D20TestResolver(sequenceRng([10, 6]));
    resolver.register({
      afterEvaluate: async (event) => {
        if (event.outcome instanceof RolledTargetOutcome && !event.outcome.succeeded) {
          return event.outcome.withResult(
            event.outcome.result.plus(1, D8, { rng: event.rng, source: "Bardic Inspiration" }),
          );
        }
      },
    });
    const outcome = await resolver.resolveAgainst(d20Test().plus(2), 15);
    expect(outcome.rolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as RolledTargetOutcome).margin).toBe(3);
  });

  it("supports Countercharm-style reroll with changed advantage via event.roll", async () => {
    const resolver = new D20TestResolver(sequenceRng([5, 8, 19]));
    const outcome = await resolver.resolveAgainst(d20Test(), 15, {
      interceptors: [
        {
          afterEvaluate: (e) =>
            e.outcome instanceof RolledTargetOutcome && !e.outcome.succeeded
              ? e.outcome.withResult(e.roll(e.outcome.test.withAdvantage("Countercharm")))
              : undefined,
        },
      ],
    });
    expect(outcome.rolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as RolledTargetOutcome).result.slots).toHaveLength(2);
  });

  it("rejects runtime null priority on register", () => {
    const resolver = new D20TestResolver(sequenceRng([10]));
    expect(() => resolver.register({ priority: null as never })).toThrow(RangeError);
  });
});
