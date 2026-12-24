import { describe, expect, it } from "vitest";
import { D8, type RandomGenerator } from "../dice/index.js";
import {
  ContestBeforeRollEvent,
  D20TestResolver,
  RolledAfterRollEvent,
  RolledTargetOutcome,
  d20Test,
  type ShortCircuitDecision,
} from "./index.js";

function sequenceRng(values: readonly number[]): RandomGenerator {
  let index = 0;
  return {
    nextInt() {
      const value = values[index++];
      if (value === undefined) throw new Error("Unexpected extra RNG call");
      return value;
    },
  };
}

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

  it("supports idempotent unsubscribe and snapshots interceptors per call", async () => {
    const calls: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([10, 12]));
    let unsubSecond: () => void = () => {};
    const unsubFirst = resolver.register({
      priority: 10,
      beforeRoll: async () => {
        calls.push("first");
        unsubSecond();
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
    unsubFirst();
    await resolver.resolve(d20Test());
    expect(calls).toEqual(["first", "second"]);
  });

  it("rejects NaN priority", () => {
    expect(() => new D20TestResolver().register({ priority: NaN })).toThrow(RangeError);
  });

  it("rejects Infinity priority", () => {
    expect(() => new D20TestResolver().register({ priority: Infinity })).toThrow(RangeError);
  });

  it("rejects short-circuiting a standalone resolve", async () => {
    let leaked: ShortCircuitDecision | undefined;
    const resolver = new D20TestResolver(sequenceRng([10]));
    await resolver.resolveAgainst(d20Test(), 10, {
      interceptors: [
        {
          beforeRoll: (event) => {
            if (event instanceof ContestBeforeRollEvent) {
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
    expect(outcome.succeeded).toBe(true);
    if (outcome.rolled) expect(outcome.margin).toBe(3);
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
    if (outcome.rolled) expect(outcome.result.slots).toHaveLength(2);
  });
});
