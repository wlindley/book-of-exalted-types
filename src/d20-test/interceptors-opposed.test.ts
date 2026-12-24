import { describe, expect, it } from "vitest";
import { D4, type RandomGenerator } from "../dice/index.js";
import {
  ContestBeforeRollEvent,
  D20TestResolver,
  RolledOpposedOutcome,
  SkippedAfterRollEvent,
  SkippedOpposedOutcome,
  d20Test,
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

describe("d20-test opposed interceptors and error guards end-to-end", () => {
  it("runs initiator roll phases before opponent roll phases", async () => {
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
    expect(outcome.succeeded).toBe(true);
  });

  it("skips roll phases for a pre-rolled side while running afterEvaluate", async () => {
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
    expect(outcome.succeeded).toBe(true);
    expect(preStealth.total).toBe(16);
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
    expect(outcome).toBeInstanceOf(SkippedOpposedOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(true);
    if (!outcome.rolled) expect(outcome.source).toBe("Blinded");
  });

  it("skips opponent roll when initiator short-circuits and supports override and promotion", async () => {
    const resolver = new D20TestResolver(sequenceRng([14, 10]));
    const preOpp = await resolver.resolve(d20Test("opponent"));
    const outcome = await resolver.resolveOpposed(d20Test("initiator"), preOpp, {
      interceptors: [
        {
          priority: 10,
          beforeRoll: (e) => (e instanceof ContestBeforeRollEvent ? e.succeed("Auto") : undefined),
          afterRoll: (e) => (e instanceof SkippedAfterRollEvent ? e.fail("Blinded") : undefined),
          afterEvaluate: (e) =>
            e.outcome instanceof SkippedOpposedOutcome
              ? e.outcome.withOverride(true, "Override")
              : undefined,
        },
        {
          priority: 0,
          afterEvaluate: (e) =>
            e.outcome instanceof SkippedOpposedOutcome && e.outcome.opponent === preOpp
              ? e.outcome.withResults(e.roll(d20Test("initiator")), preOpp)
              : undefined,
        },
      ],
    });
    expect(outcome).toBeInstanceOf(RolledOpposedOutcome);
    if (outcome.rolled) expect(outcome.margin).toBe(-4);
    expect(outcome.succeeded).toBe(true);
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
