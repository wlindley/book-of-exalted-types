import { describe, expect, it } from "vitest";
import { D4, type RandomGenerator } from "../dice/index.js";
import { d20Test } from "./d20-test.js";
import { ContestBeforeRollEvent } from "./events.js";
import { OpposedTestOutcome, RolledOpposedOutcome } from "./opposed-outcome.js";
import { D20TestResolver } from "./resolver.js";
import { RolledTargetOutcome } from "./target-outcome.js";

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

describe("D20TestResolver opposed resolution and error guards", () => {
  it("resolves two unrolled checks sequentially with initiator then opponent", async () => {
    const order: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([14, 11]));
    resolver.register({
      beforeRoll: (event) => {
        order.push(`before:${event.test.context}`);
      },
      afterRoll: (event) => {
        order.push(`after:${event.test.context}`);
      },
    });
    const outcome = await resolver.resolveOpposed(
      d20Test("initiator").plus(2),
      d20Test("opponent").plus(5),
    );
    expect(order).toEqual([
      "before:initiator",
      "after:initiator",
      "before:opponent",
      "after:opponent",
    ]);
    expect(outcome.rolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
    if (outcome.rolled) {
      expect(outcome.margin).toBe(0);
      expect(outcome.isInitiatorPreRolled).toBe(false);
      expect(outcome.isOpponentPreRolled).toBe(false);
    }
  });

  it("skips roll phases for pre-rolled initiator or opponent and supports situational updates", async () => {
    const events: string[] = [];
    const resolver = new D20TestResolver(sequenceRng([14, 12, 3]));
    const preStealth = await resolver.resolve(d20Test("stealth").plus(2));
    resolver.register({
      beforeRoll: (event) => {
        events.push(`before:${event.test.context}`);
      },
      afterEvaluate: (event) => {
        if (event.outcome instanceof RolledOpposedOutcome) {
          return event.outcome.withInitiator(
            event.outcome.initiator.plus(1, D4, { rng: event.rng, source: "Guidance" }),
          );
        }
      },
    });
    const outcome = await resolver.resolveOpposed(d20Test("perception").plus(1), preStealth);
    expect(events).toEqual(["before:perception"]);
    expect(outcome).toBeInstanceOf(OpposedTestOutcome);
    expect(outcome.isInitiatorPreRolled).toBe(false);
    expect(outcome.isOpponentPreRolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
    expect(preStealth.total).toBe(16);
  });

  it("supports pre-rolled initiator opposed by an unrolled or pre-rolled opponent", async () => {
    const resolver = new D20TestResolver(sequenceRng([15, 10]));
    const preInit = await resolver.resolve(d20Test("init"));
    const outcome = await resolver.resolveOpposed(preInit, d20Test("opp"));
    expect(outcome.rolled).toBe(true);
    expect(outcome.isInitiatorPreRolled).toBe(true);
    expect(outcome.isOpponentPreRolled).toBe(false);
    expect(outcome.succeeded).toBe(true);

    const bothPre = await resolver.resolveOpposed(preInit, preInit);
    expect(bothPre.rolled).toBe(true);
    expect(bothPre.isInitiatorPreRolled).toBe(true);
    expect(bothPre.isOpponentPreRolled).toBe(true);
    expect(bothPre.succeeded).toBe(true);
  });

  it("flips short-circuit polarity when opponent auto-fails beforeRoll", async () => {
    const resolver = new D20TestResolver(sequenceRng([4]));
    resolver.register({
      beforeRoll: (event) => {
        if (event instanceof ContestBeforeRollEvent && event.test.context === "opponent") {
          return event.fail("Blinded");
        }
      },
    });
    const outcome = await resolver.resolveOpposed(d20Test("initiator"), d20Test("opponent"));
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(true);
    if (!outcome.rolled) expect(outcome.source).toBe("Blinded");
  });

  it("skips opponent roll when initiator short-circuits in beforeRoll", async () => {
    const resolver = new D20TestResolver(sequenceRng([]));
    resolver.register({
      beforeRoll: (event) => {
        if (event instanceof ContestBeforeRollEvent && event.test.context === "initiator") {
          return event.succeed("Auto Win");
        }
      },
    });
    const outcome = await resolver.resolveOpposed(d20Test("initiator"), d20Test("opponent"));
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(true);
  });

  it("supports per-call rng override and rejects mismatched afterEvaluate return types", async () => {
    const resolver = new D20TestResolver();
    const res = await resolver.resolve(d20Test(), { rng: sequenceRng([13]) });
    expect(res.total).toBe(13);

    const dummyOpposed = new RolledOpposedOutcome(res, res, {
      isInitiatorPreRolled: true,
      isOpponentPreRolled: true,
    });
    await expect(
      resolver.resolveAgainst(d20Test(), 10, {
        rng: sequenceRng([12]),
        interceptors: [{ afterEvaluate: () => dummyOpposed }],
      }),
    ).rejects.toThrow(TypeError);

    const dummyTarget = new RolledTargetOutcome(d20Test(), 10, res);
    await expect(
      resolver.resolveOpposed(res, res, {
        rng: sequenceRng([]),
        interceptors: [{ afterEvaluate: () => dummyTarget }],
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
});
