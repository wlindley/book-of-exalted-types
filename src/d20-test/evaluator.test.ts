import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20Test,
  D20TestResolver,
  MeetOrBeatEvaluator,
  RolledTargetOutcome,
  SkippedTargetOutcome,
  d20Test,
  type D20TestInit,
  type TargetOutcomeEvaluator,
} from "./index.js";

function constantEvaluator(result: boolean, kind = "stub"): TargetOutcomeEvaluator {
  return { kind, evaluate: () => result };
}

describe("D20Test evaluator", () => {
  it("defaults evaluator to undefined", () => {
    expect(d20Test().evaluator).toBeUndefined();
  });

  it("sets evaluator immutably via withEvaluator while preserving fields", () => {
    const evaluator = constantEvaluator(true);
    const base = d20Test({ actorId: "a1" }).plus(2, "Bonus");
    const updated = base.withEvaluator(evaluator);

    expect(updated).not.toBe(base);
    expect(base.evaluator).toBeUndefined();
    expect(updated.evaluator).toBe(evaluator);
    expect(updated.modifiers).toHaveLength(1);
  });

  it("preserves evaluator across subsequent builder updates", () => {
    const evaluator = constantEvaluator(true);
    const updated = d20Test().withEvaluator(evaluator).plus(3, "Bonus");

    expect(updated.evaluator).toBe(evaluator);
    expect(updated.modifiers).toHaveLength(1);
  });

  it("uses test.evaluator automatically in resolveAgainst", async () => {
    const evaluator = constantEvaluator(false);
    const test = d20Test().withEvaluator(evaluator);
    const outcome = await new D20TestResolver(sequenceRng([20])).resolveAgainst(test, 10);

    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect(outcome.evaluator).toBe(evaluator);
    expect(outcome.succeeded).toBe(false);
  });

  it("prefers per-call options.evaluator over test.evaluator in resolveAgainst", async () => {
    const testEvaluator = constantEvaluator(false, "test-eval");
    const callEvaluator = constantEvaluator(true, "call-eval");
    const test = d20Test().withEvaluator(testEvaluator);
    const outcome = await new D20TestResolver(sequenceRng([1])).resolveAgainst(test, 20, {
      evaluator: callEvaluator,
    });

    expect(outcome.evaluator).toBe(callEvaluator);
    expect(outcome.succeeded).toBe(true);
  });

  it("uses evaluator attached by a beforeRoll interceptor in resolveAgainst", async () => {
    const swapped = constantEvaluator(true, "swapped");
    const outcome = await new D20TestResolver(sequenceRng([1])).resolveAgainst(d20Test(), 20, {
      interceptors: [{ beforeRoll: (e) => e.test.withEvaluator(swapped) }],
    });

    expect(outcome.evaluator).toBe(swapped);
    expect(outcome.succeeded).toBe(true);
  });

  it("preserves test.evaluator on SkippedTargetOutcome when promoted via withResult", async () => {
    const evaluator = constantEvaluator(true, "custom");
    const test = d20Test().withEvaluator(evaluator).withForcedOutcome(false, "Chose to fail");
    const outcome = await new D20TestResolver(sequenceRng([1])).resolveAgainst(test, 20, {
      interceptors: [
        {
          afterEvaluate: (e) =>
            e.outcome instanceof SkippedTargetOutcome
              ? e.outcome.withResult(e.roll(e.outcome.test))
              : undefined,
        },
      ],
    });

    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect(outcome.evaluator).toBe(evaluator);
    expect(outcome.succeeded).toBe(true);
  });

  it("ignores test.evaluator during standalone resolve and resolveOpposed", async () => {
    const evaluator = constantEvaluator(false);
    const resolver = new D20TestResolver(sequenceRng([18, 15, 10]));
    const test = d20Test().withEvaluator(evaluator);

    const standalone = await resolver.resolve(test);
    const opposed = await resolver.resolveOpposed(test, d20Test());

    expect(standalone.total).toBe(18);
    expect(opposed.succeeded).toBe(true);
  });

  it("serializes evaluator metadata cleanly to JSON and accepts evaluator in D20TestInit", () => {
    const evaluator = new MeetOrBeatEvaluator();
    const init: D20TestInit<{ actorId: string }> = { context: { actorId: "a1" }, evaluator };
    const test = new D20Test(init);

    expect(test.evaluator).toBe(evaluator);
    expect(JSON.parse(JSON.stringify(test)).evaluator).toEqual({ kind: "meet-or-beat" });
  });

  it("rejects non-integer target in MeetOrBeatEvaluator.evaluate", () => {
    expect(() => new MeetOrBeatEvaluator().evaluate({ rawD20: 15, total: 15 }, 12.5)).toThrow(
      RangeError,
    );
  });
});
