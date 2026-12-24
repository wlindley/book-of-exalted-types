import { describe, expect, it } from "vitest";
import { D4, type RandomGenerator } from "../dice/index.js";
import { d20Test } from "./d20-test.js";
import { ContestBeforeRollEvent } from "./events.js";
import { OpposedTestOutcome, RolledOpposedOutcome } from "./opposed-outcome.js";
import { D20TestResolver } from "./resolver.js";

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

  it("skips roll phases for a pre-rolled opponent and supports situational updates", async () => {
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

  it("supports a pre-rolled initiator opposed by an unrolled opponent", async () => {
    const resolver = new D20TestResolver(sequenceRng([15, 10]));
    const preInit = await resolver.resolve(d20Test("init"));
    const outcome = await resolver.resolveOpposed(preInit, d20Test("opp"));
    expect(outcome.rolled).toBe(true);
    expect(outcome.isInitiatorPreRolled).toBe(true);
    expect(outcome.isOpponentPreRolled).toBe(false);
    expect(outcome.succeeded).toBe(true);
  });

  it("supports resolving two pre-rolled results without rolling dice", async () => {
    const resolver = new D20TestResolver(sequenceRng([15, 10]));
    const preInit = await resolver.resolve(d20Test("init"));
    const preOpp = await resolver.resolve(d20Test("opp"));
    const outcome = await resolver.resolveOpposed(preInit, preOpp);
    expect(outcome.rolled).toBe(true);
    expect(outcome.isInitiatorPreRolled).toBe(true);
    expect(outcome.isOpponentPreRolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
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

  it("supports per-call rng override", async () => {
    const resolver = new D20TestResolver();
    const res = await resolver.resolve(d20Test(), { rng: sequenceRng([13]) });
    expect(res.total).toBe(13);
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

  it("rejects returning a TargetTestOutcome from resolveOpposed afterEvaluate", async () => {
    const resolver = new D20TestResolver(sequenceRng([13, 10, 10]));
    const target = await resolver.resolveAgainst(d20Test(), 10);
    await expect(
      resolver.resolveOpposed(d20Test(), d20Test(), {
        interceptors: [{ afterEvaluate: () => target }],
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
