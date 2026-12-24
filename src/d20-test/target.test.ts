import { describe, expect, it } from "vitest";
import type { RandomGenerator } from "../dice/index.js";
import {
  D20TestOutcome,
  D20TestResolver,
  RolledTargetOutcome,
  TargetTestOutcome,
  d20Test,
  type TargetOutcomeEvaluator,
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

describe("d20-test target resolution end-to-end", () => {
  it("succeeds when total meets target DC with margin 0", async () => {
    const outcome = await new D20TestResolver(sequenceRng([12])).resolveAgainst(
      d20Test().plus(3),
      15,
    );
    expect(outcome).toBeInstanceOf(D20TestOutcome);
    expect(outcome).toBeInstanceOf(TargetTestOutcome);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect(outcome.rolled).toBe(true);
    expect(outcome.target).toBe(15);
    expect(outcome.margin).toBe(0);
    expect(outcome.naturalSucceeded).toBe(true);
    expect(outcome.succeeded).toBe(true);
  });

  it("fails when total is below target DC with negative margin", async () => {
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(
      d20Test().plus(2),
      15,
    );
    expect(outcome.margin).toBe(-3);
    expect(outcome.naturalSucceeded).toBe(false);
    expect(outcome.succeeded).toBe(false);
  });

  it("supports custom TargetOutcomeEvaluator (e.g., nat 20 auto-hit and nat 1 auto-miss)", async () => {
    const attackEval: TargetOutcomeEvaluator = {
      evaluate: (roll, ac) =>
        roll.rawD20 === 20 ? true : roll.rawD20 === 1 ? false : roll.total >= ac,
    };
    const nat20 = await new D20TestResolver(sequenceRng([20])).resolveAgainst(d20Test(), 25, {
      evaluator: attackEval,
    });
    expect(nat20.margin).toBe(-5);
    expect(nat20.succeeded).toBe(true);

    const nat1 = await new D20TestResolver(sequenceRng([1])).resolveAgainst(
      d20Test().plus(15),
      10,
      { evaluator: attackEval },
    );
    expect(nat1.margin).toBe(6);
    expect(nat1.succeeded).toBe(false);
  });

  it("recomputes outcome on withResult and preserves post-roll overrides", async () => {
    const failed = await new D20TestResolver(sequenceRng([10])).resolveAgainst(d20Test(), 15);
    const boosted = failed.withResult(failed.result.plus(6, "Bardic Inspiration"));
    expect(boosted.margin).toBe(1);
    expect(boosted.succeeded).toBe(true);

    const overridden = failed.withOverride(true, "Legendary Resistance");
    const lowered = overridden.withResult(failed.result.minus(2));
    expect(overridden.naturalSucceeded).toBe(false);
    expect(overridden.override).toEqual({ succeeded: true, source: "Legendary Resistance" });
    expect(lowered.succeeded).toBe(true);
    expect(lowered.margin).toBe(-7);
  });

  it("supports unlabeled overrides and per-call rng override", async () => {
    const resolver = new D20TestResolver();
    const outcome = await resolver.resolveAgainst(d20Test(), 15, { rng: sequenceRng([10]) });
    const overridden = outcome.withOverride(true);
    expect(overridden.override).toEqual({ succeeded: true });
    expect(overridden.succeeded).toBe(true);
  });

  it("rejects non-integer target in resolveAgainst", async () => {
    await expect(
      new D20TestResolver(sequenceRng([])).resolveAgainst(d20Test(), 12.5),
    ).rejects.toThrow(RangeError);
  });

  it("rejects NaN target in resolveAgainst", async () => {
    await expect(
      new D20TestResolver(sequenceRng([])).resolveAgainst(d20Test(), NaN),
    ).rejects.toThrow(RangeError);
  });
});
