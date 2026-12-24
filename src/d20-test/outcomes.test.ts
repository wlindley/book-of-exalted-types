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
import { rollD20Test } from "./roll-core.js";
import {
  RolledTargetOutcome,
  SkippedTargetOutcome,
  TargetTestOutcome,
} from "./target-outcome.js";

function fixedRng(value: number): RandomGenerator {
  return { nextInt: () => value };
}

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

describe("OpposedTestOutcome", () => {
  it("favors initiator on ties (meets-it-beats-it)", () => {
    const init = rollD20Test(d20Test().plus(3), fixedRng(10));
    const opp = rollD20Test(d20Test().plus(5), fixedRng(8));
    const tied = new RolledOpposedOutcome(init, opp, {
      isInitiatorPreRolled: false,
      isOpponentPreRolled: true,
    });
    expect(tied).toBeInstanceOf(OpposedTestOutcome);
    expect(tied.rolled).toBe(true);
    expect(tied.margin).toBe(0);
    expect(tied.succeeded).toBe(true);
    expect(tied.isInitiatorPreRolled).toBe(false);
    expect(tied.isOpponentPreRolled).toBe(true);
  });

  it("recomputes opposed outcome on withOpponent and withInitiator", () => {
    const init = rollD20Test(d20Test().plus(3), fixedRng(10));
    const opp = rollD20Test(d20Test().plus(5), fixedRng(8));
    const tied = new RolledOpposedOutcome(init, opp, {
      isInitiatorPreRolled: false,
      isOpponentPreRolled: false,
    });
    const losing = tied.withOpponent(opp.plus(2, "Situational"));
    const recovered = losing.withInitiator(init.plus(4, "Bardic Inspiration"));
    expect(losing.margin).toBe(-2);
    expect(losing.succeeded).toBe(false);
    expect(recovered.margin).toBe(2);
    expect(recovered.succeeded).toBe(true);
  });

  it("applies overrides on RolledOpposedOutcome", () => {
    const init = rollD20Test(d20Test(), fixedRng(8));
    const opp = rollD20Test(d20Test(), fixedRng(15));
    const overridden = new RolledOpposedOutcome(init, opp, {
      isInitiatorPreRolled: false,
      isOpponentPreRolled: false,
    }).withOverride(true, "Override");
    expect(overridden.naturalSucceeded).toBe(false);
    expect(overridden.succeeded).toBe(true);
  });

  it("models skipped opposed outcomes with override and promotion to rolled", () => {
    const initTest = d20Test();
    const oppResult = rollD20Test(d20Test(), fixedRng(14));
    const skipped = new SkippedOpposedOutcome(
      initTest,
      oppResult,
      { succeeded: false, source: "Blinded" },
      { isInitiatorPreRolled: false, isOpponentPreRolled: true },
    );
    expect(skipped).toBeInstanceOf(OpposedTestOutcome);
    expect(skipped.rolled).toBe(false);
    expect(skipped.succeeded).toBe(false);
    expect(skipped.source).toBe("Blinded");

    const overridden = skipped.withOverride(true);
    expect(overridden.override).toEqual({ succeeded: true });
    expect(overridden.succeeded).toBe(true);

    const promoted = overridden.withResults(rollD20Test(initTest, fixedRng(10)), oppResult);
    expect(promoted).toBeInstanceOf(RolledOpposedOutcome);
    expect(promoted.margin).toBe(-4);
    expect(promoted.succeeded).toBe(true);
  });
});
