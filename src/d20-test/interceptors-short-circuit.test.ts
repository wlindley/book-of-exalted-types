import { describe, expect, it } from "vitest";
import type { RandomGenerator } from "../dice/index.js";
import {
  ContestBeforeRollEvent,
  D20TestResolver,
  RolledTargetOutcome,
  SkippedAfterRollEvent,
  SkippedTargetOutcome,
  TargetTestOutcome,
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
    if (!outcome.rolled) expect(outcome.source).toBe("Divine");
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
    if (outcome.rolled) expect(outcome.margin).toBe(-3);
    expect(outcome.succeeded).toBe(true);
  });
});
