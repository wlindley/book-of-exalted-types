import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ContestBeforeRollEvent,
  D20TestResolver,
  RolledTargetOutcome,
  SkippedAfterRollEvent,
  SkippedTargetOutcome,
  TargetTestOutcome,
  d20Test,
} from "./index.js";

describe("d20-test target short-circuit lifecycle end-to-end", () => {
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
    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.naturalSucceeded).toBe(true);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedTargetOutcome).forced.source).toBe("Divine");
  });

  it("promotes a skipped target outcome in afterRoll", async () => {
    const resolver = new D20TestResolver(sequenceRng([17]));
    const outcome = await resolver.resolveAgainst(d20Test(), 15, {
      interceptors: [
        { beforeRoll: (e) => (e instanceof ContestBeforeRollEvent ? e.fail("Blinded") : undefined) },
        { afterRoll: (e) => (e instanceof SkippedAfterRollEvent ? e.roll(e.test) : undefined) },
      ],
    });
    expect(outcome.rolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
  });

  it("promotes a skipped target outcome in afterEvaluate while preserving overrides", async () => {
    const resolver = new D20TestResolver(sequenceRng([10]));
    const outcome = await resolver.resolveAgainst(d20Test().plus(2), 15, {
      interceptors: [
        {
          priority: 10,
          beforeRoll: (e) => (e instanceof ContestBeforeRollEvent ? e.fail() : undefined),
          afterEvaluate: (e) =>
            e.outcome instanceof SkippedTargetOutcome
              ? e.outcome.withOverride(true, "Override")
              : undefined,
        },
        {
          priority: 0,
          afterEvaluate: (e) =>
            e.outcome instanceof SkippedTargetOutcome
              ? e.outcome.withResult(e.roll(e.outcome.test))
              : undefined,
        },
      ],
    });
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledTargetOutcome).margin).toBe(-3);
    expect(outcome.succeeded).toBe(true);
  });

  it("serializes SkippedTargetOutcome cleanly to JSON", async () => {
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(
      d20Test({ actorId: "guard" }),
      15,
      { interceptors: [{ beforeRoll: (e) => (e.canShortCircuit ? e.fail("Blinded") : undefined) }] },
    );

    expect(JSON.parse(JSON.stringify(outcome))).toEqual({
      kind: "target",
      rolled: false,
      target: 15,
      evaluator: { kind: "meet-or-beat" },
      forced: { succeeded: false, source: "Blinded" },
      test: {
        context: { actorId: "guard" },
        modifiers: [],
        advantageSources: [],
        disadvantageSources: [],
        floors: [],
        rerollRules: [],
      },
    });
  });
});
