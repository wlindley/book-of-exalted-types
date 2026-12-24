import { describe, expect, it } from "vitest";
import { D8, type RandomGenerator } from "../dice/index.js";
import { d20Test } from "./d20-test.js";
import {
  ContestBeforeRollEvent,
  RolledAfterRollEvent,
  ShortCircuitDecision,
  SkippedAfterRollEvent,
} from "./events.js";
import { D20TestResolver } from "./resolver.js";
import { RolledTargetOutcome, TargetTestOutcome } from "./target-outcome.js";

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

describe("D20TestResolver standalone and priority ordering", () => {
  it("resolves standalone tests through beforeRoll, afterRoll, and resolved", async () => {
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
    const resolver = new D20TestResolver(sequenceRng([10]));
    await expect(
      resolver.resolve(d20Test(), {
        interceptors: [{ beforeRoll: () => new ShortCircuitDecision(false) }],
      }),
    ).rejects.toThrow(TypeError);
  });
});

describe("D20TestResolver target resolution and short-circuits", () => {
  it("runs all 4 phases and supports async afterEvaluate reactions", async () => {
    const resolver = new D20TestResolver(sequenceRng([10, 6]));
    resolver.register({
      afterEvaluate: async (event) => {
        if (event.outcome instanceof RolledTargetOutcome && !event.outcome.succeeded) {
          return event.outcome.withResult(
            event.outcome.result.plus(1, D8, {
              rng: event.rng,
              source: "Bardic Inspiration",
            }),
          );
        }
      },
    });
    const outcome = await resolver.resolveAgainst(d20Test().plus(2), 15);
    expect(outcome.succeeded).toBe(true);
    if (outcome.rolled) expect(outcome.margin).toBe(3);
  });

  it("fires afterRoll, afterEvaluate, and resolved when beforeRoll short-circuits", async () => {
    const seen: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([]));
    resolver.register({
      beforeRoll: (event) => {
        seen.push("beforeRoll");
        if (event instanceof ContestBeforeRollEvent) return event.fail("Voluntary");
      },
      afterRoll: (event) => {
        seen.push(event.rolled ? "afterRoll:rolled" : "afterRoll:skipped");
        if (event instanceof SkippedAfterRollEvent) return event.succeed("Divine");
      },
      afterEvaluate: (event) => {
        seen.push("afterEvaluate");
        if (event.outcome instanceof TargetTestOutcome) {
          return event.outcome.withOverride(false, "Countered");
        }
      },
      resolved: () => {
        seen.push("resolved");
      },
    });
    const outcome = await resolver.resolveAgainst(d20Test(), 15);
    expect(seen).toEqual(["beforeRoll", "afterRoll:skipped", "afterEvaluate", "resolved"]);
    expect(outcome.rolled).toBe(false);
    expect(outcome.naturalSucceeded).toBe(true);
    expect(outcome.succeeded).toBe(false);
  });

  it("allows afterRoll to promote a skipped roll back into a real roll", async () => {
    const resolver = new D20TestResolver(sequenceRng([17]));
    const promoted = await resolver.resolveAgainst(d20Test(), 15, {
      interceptors: [
        { beforeRoll: (e) => (e instanceof ContestBeforeRollEvent ? e.fail("Blinded") : undefined) },
        { afterRoll: (e) => (e instanceof SkippedAfterRollEvent ? e.roll(e.test) : undefined) },
      ],
    });
    expect(promoted.rolled).toBe(true);
    expect(promoted.succeeded).toBe(true);
  });

  it("allows afterRoll to replace a skipped decision with failure", async () => {
    const resolver = new D20TestResolver(sequenceRng([]));
    const refailed = await resolver.resolveAgainst(d20Test(), 15, {
      interceptors: [
        { beforeRoll: (e) => (e instanceof ContestBeforeRollEvent ? e.succeed("Auto") : undefined) },
        { afterRoll: (e) => (e instanceof SkippedAfterRollEvent ? e.fail("Overridden") : undefined) },
      ],
    });
    expect(refailed.rolled).toBe(false);
    expect(refailed.succeeded).toBe(false);
  });

  it("supports Countercharm-style reroll via event.roll", async () => {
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

  it("supports custom evaluators in resolveAgainst", async () => {
    const resolver = new D20TestResolver(sequenceRng([19]));
    const outcome = await resolver.resolveAgainst(d20Test(), 25, {
      evaluator: { evaluate: (roll, target) => roll.rawD20 === 19 || roll.total >= target },
    });
    expect(outcome.rolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
    if (outcome.rolled) expect(outcome.margin).toBe(-6);
  });
});
