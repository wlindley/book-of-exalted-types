import { describe, expect, it } from "vitest";
import { D4 } from "../dice/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20Test,
  D20TestResolver,
  RolledOpposedOutcome,
  SkippedAfterRollEvent,
  SkippedOpposedOutcome,
  d20Test,
} from "./index.js";

describe("d20-test opposed interceptors end-to-end", () => {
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
        if (event.canShortCircuit && event.test.context === "opponent") {
          return event.fail("Blinded");
        }
      },
    });
    const outcome = await resolver.resolveOpposed(d20Test("initiator"), d20Test("opponent"));
    expect(outcome).toBeInstanceOf(SkippedOpposedOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as SkippedOpposedOutcome<string>).forced.source).toBe("Blinded");
  });

  it("flips short-circuit polarity when opponent auto-succeeds beforeRoll", async () => {
    const resolver = new D20TestResolver(sequenceRng([19]));
    resolver.register({
      beforeRoll: (event) => {
        if (event.canShortCircuit && event.test.context === "opponent") {
          return event.succeed("Unstoppable");
        }
      },
    });
    const outcome = await resolver.resolveOpposed(d20Test("initiator"), d20Test("opponent"));
    expect(outcome).toBeInstanceOf(SkippedOpposedOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedOpposedOutcome<string>).forced.source).toBe("Unstoppable");
  });

  it("skips an unrolled opponent when initiator short-circuits beforeRoll", async () => {
    const seen: string[] = [];
    const opponent = d20Test("opponent");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveOpposed(
      d20Test("initiator"),
      opponent,
      {
        interceptors: [
          {
            beforeRoll: (event) => {
              seen.push(`before:${event.test.context}`);
              if (event.canShortCircuit && event.test.context === "initiator") {
                return event.fail("Paralyzed");
              }
            },
            afterRoll: (event) => {
              seen.push(`after:${event.test.context}`);
            },
          },
        ],
      },
    );
    expect(seen).toEqual(["before:initiator", "after:initiator"]);
    expect(outcome).toBeInstanceOf(SkippedOpposedOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(false);
    const skipped = outcome as SkippedOpposedOutcome<string>;
    expect(skipped.opponent).toBe(opponent);
    expect(skipped.opponent).toBeInstanceOf(D20Test);
    expect(skipped.forced.source).toBe("Paralyzed");
  });

  it("supports replacing a skipped initiator outcome and promoting it with overrides", async () => {
    const resolver = new D20TestResolver(sequenceRng([14, 10]));
    const preOpp = await resolver.resolve(d20Test("opponent"));
    const outcome = await resolver.resolveOpposed(d20Test("initiator"), preOpp, {
      interceptors: [
        {
          priority: 10,
          beforeRoll: (e) => (e.canShortCircuit ? e.succeed("Auto") : undefined),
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
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledOpposedOutcome<string>).margin).toBe(-4);
    expect(outcome.succeeded).toBe(true);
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

  it("serializes SkippedOpposedOutcome cleanly to JSON", async () => {
    const outcome = await new D20TestResolver(sequenceRng([])).resolveOpposed(
      d20Test("rogue"),
      d20Test("guard"),
      { interceptors: [{ beforeRoll: (e) => (e.canShortCircuit ? e.fail("Incapacitated") : undefined) }] },
    );

    expect(JSON.parse(JSON.stringify(outcome))).toEqual({
      kind: "opposed",
      rolled: false,
      isInitiatorPreRolled: false,
      isOpponentPreRolled: false,
      forced: { succeeded: false, source: "Incapacitated" },
      initiator: {
        context: "rogue",
        modifiers: [],
        advantageSources: [],
        disadvantageSources: [],
        floors: [],
        rerollRules: [],
      },
      opponent: {
        context: "guard",
        modifiers: [],
        advantageSources: [],
        disadvantageSources: [],
        floors: [],
        rerollRules: [],
      },
    });
  });
});
