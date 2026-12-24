import { describe, expect, it } from "vitest";
import type { RandomGenerator } from "../dice/index.js";
import { d20Test } from "./d20-test.js";
import { ContestBeforeRollEvent } from "./events.js";
import {
  OpposedTestOutcome,
  RolledOpposedOutcome,
  SkippedOpposedOutcome,
} from "./opposed-outcome.js";
import {
  MEET_OR_BEAT_EVALUATOR,
  type TargetOutcomeEvaluator,
} from "./outcome-evaluator.js";
import { D20TestResolver } from "./resolver.js";
import {
  RolledTargetOutcome,
  SkippedTargetOutcome,
  TargetTestOutcome,
} from "./target-outcome.js";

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

describe("TargetTestOutcome via D20TestResolver", () => {
  it("evaluates rolled target checks with meet-or-beat and margin", async () => {
    const outcome = await new D20TestResolver(sequenceRng([12])).resolveAgainst(
      d20Test().plus(3),
      15,
    );
    expect(outcome).toBeInstanceOf(TargetTestOutcome);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect(outcome.rolled).toBe(true);
    if (outcome.rolled) expect(outcome.margin).toBe(0);
    expect(outcome.naturalSucceeded).toBe(true);
    expect(outcome.succeeded).toBe(true);
    expect(outcome.evaluator).toBe(MEET_OR_BEAT_EVALUATOR);
  });

  it("supports custom TargetOutcomeEvaluator (e.g., nat 20 auto-hit)", async () => {
    const attackEval: TargetOutcomeEvaluator = {
      evaluate: (roll, ac) =>
        roll.rawD20 === 20 ? true : roll.rawD20 === 1 ? false : roll.total >= ac,
    };
    const outcome = await new D20TestResolver(sequenceRng([20])).resolveAgainst(d20Test(), 25, {
      evaluator: attackEval,
    });
    if (outcome.rolled) expect(outcome.margin).toBe(-5);
    expect(outcome.succeeded).toBe(true);
  });

  it("preserves post-roll overrides across withResult updates", async () => {
    const outcome = await new D20TestResolver(sequenceRng([10, 8])).resolveAgainst(d20Test(), 15, {
      interceptors: [
        {
          priority: 10,
          afterEvaluate: (e) =>
            e.outcome instanceof RolledTargetOutcome
              ? e.outcome.withOverride(true, "Legendary Resistance")
              : undefined,
        },
        {
          priority: 0,
          afterEvaluate: (e) =>
            e.outcome instanceof RolledTargetOutcome
              ? e.outcome.withResult(e.roll(e.outcome.test))
              : undefined,
        },
      ],
    });
    expect(outcome.naturalSucceeded).toBe(false);
    expect(outcome.override).toEqual({ succeeded: true, source: "Legendary Resistance" });
    expect(outcome.succeeded).toBe(true);
    if (outcome.rolled) expect(outcome.margin).toBe(-7);
  });

  it("models skipped target outcomes and supports override", async () => {
    const skipped = await new D20TestResolver(sequenceRng([])).resolveAgainst(
      d20Test().plus(2),
      15,
      {
        interceptors: [
          {
            beforeRoll: (e) =>
              e instanceof ContestBeforeRollEvent ? e.fail("Voluntary Failure") : undefined,
          },
        ],
      },
    );
    expect(skipped).toBeInstanceOf(SkippedTargetOutcome);
    expect(skipped.rolled).toBe(false);
    expect(skipped.succeeded).toBe(false);
    if (!skipped.rolled) expect(skipped.source).toBe("Voluntary Failure");

    const overridden = skipped.withOverride(true, "Legendary Resistance");
    expect(overridden.naturalSucceeded).toBe(false);
    expect(overridden.succeeded).toBe(true);
  });

  it("promotes a skipped target outcome to rolled while preserving overrides", async () => {
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(
      d20Test().plus(2),
      15,
      {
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
      },
    );
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    if (outcome.rolled) expect(outcome.margin).toBe(-3);
    expect(outcome.succeeded).toBe(true);
  });

  it("rejects non-integer target in resolveAgainst", async () => {
    await expect(new D20TestResolver(sequenceRng([])).resolveAgainst(d20Test(), 12.5)).rejects.toThrow(
      RangeError,
    );
  });

  it("rejects NaN target in resolveAgainst", async () => {
    await expect(new D20TestResolver(sequenceRng([])).resolveAgainst(d20Test(), NaN)).rejects.toThrow(
      RangeError,
    );
  });
});

describe("OpposedTestOutcome via D20TestResolver", () => {
  it("favors initiator on ties (meets-it-beats-it)", async () => {
    const resolver = new D20TestResolver(sequenceRng([8, 10]));
    const preOpp = await resolver.resolve(d20Test().plus(5));
    const tied = await resolver.resolveOpposed(d20Test().plus(3), preOpp);
    expect(tied).toBeInstanceOf(OpposedTestOutcome);
    expect(tied).toBeInstanceOf(RolledOpposedOutcome);
    expect(tied.rolled).toBe(true);
    if (tied.rolled) expect(tied.margin).toBe(0);
    expect(tied.succeeded).toBe(true);
    expect(tied.isInitiatorPreRolled).toBe(false);
    expect(tied.isOpponentPreRolled).toBe(true);
  });

  it("recomputes opposed outcome on withOpponent and withInitiator", async () => {
    const resolver = new D20TestResolver(sequenceRng([10, 8]));
    const tied = await resolver.resolveOpposed(d20Test().plus(3), d20Test().plus(5));
    expect(tied.rolled).toBe(true);
    if (tied.rolled) {
      const losing = tied.withOpponent(tied.opponent.plus(2, "Situational"));
      const recovered = losing.withInitiator(tied.initiator.plus(4, "Bardic Inspiration"));
      expect(losing.margin).toBe(-2);
      expect(losing.succeeded).toBe(false);
      expect(recovered.margin).toBe(2);
      expect(recovered.succeeded).toBe(true);
    }
  });

  it("applies overrides on RolledOpposedOutcome", async () => {
    const resolver = new D20TestResolver(sequenceRng([8, 15]));
    const outcome = await resolver.resolveOpposed(d20Test(), d20Test(), {
      interceptors: [
        {
          afterEvaluate: (e) =>
            e.outcome instanceof RolledOpposedOutcome
              ? e.outcome.withOverride(true, "Override")
              : undefined,
        },
      ],
    });
    expect(outcome.naturalSucceeded).toBe(false);
    expect(outcome.succeeded).toBe(true);
  });

  it("models skipped opposed outcomes with override and promotion to rolled", async () => {
    const resolver = new D20TestResolver(sequenceRng([14, 10]));
    const oppResult = await resolver.resolve(d20Test());
    const skipped = await resolver.resolveOpposed(d20Test(), oppResult, {
      interceptors: [
        {
          beforeRoll: (e) => (e instanceof ContestBeforeRollEvent ? e.fail("Blinded") : undefined),
        },
      ],
    });
    expect(skipped).toBeInstanceOf(SkippedOpposedOutcome);
    expect(skipped.rolled).toBe(false);
    expect(skipped.succeeded).toBe(false);
    if (!skipped.rolled) {
      expect(skipped.source).toBe("Blinded");
      const overridden = skipped.withOverride(true);
      expect(overridden.override).toEqual({ succeeded: true });
      expect(overridden.succeeded).toBe(true);
      const initResult = await resolver.resolve(d20Test());
      const promoted = overridden.withResults(initResult, oppResult);
      expect(promoted).toBeInstanceOf(RolledOpposedOutcome);
      expect(promoted.margin).toBe(-4);
      expect(promoted.succeeded).toBe(true);
    }
  });
});
