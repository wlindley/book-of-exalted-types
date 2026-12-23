import { describe, expect, it } from "vitest";
import type { RandomGenerator } from "../dice/index.js";
import { d20Test } from "./d20-test.js";
import {
  OpposedTestOutcome,
  RolledOpposedOutcome,
  SkippedOpposedOutcome,
} from "./opposed-outcome.js";
import {
  MEET_OR_BEAT_EVALUATOR,
  type TargetOutcomeEvaluator,
} from "./outcome-evaluator.js";
import { rollD20Test } from "./roll-core.js";
import {
  RolledTargetOutcome,
  SkippedTargetOutcome,
  TargetTestOutcome,
} from "./target-outcome.js";

function fixedRng(value: number): RandomGenerator {
  return { nextInt: () => value };
}

describe("TargetTestOutcome", () => {
  it("evaluates rolled target checks with meet-or-beat and margin", () => {
    const test = d20Test().plus(3);
    const result = rollD20Test(test, fixedRng(12));
    const outcome = new RolledTargetOutcome(test, 15, result);
    expect(outcome).toBeInstanceOf(TargetTestOutcome);
    expect(outcome.rolled).toBe(true);
    expect(outcome.margin).toBe(0);
    expect(outcome.naturalSucceeded).toBe(true);
    expect(outcome.succeeded).toBe(true);
    expect(outcome.evaluator).toBe(MEET_OR_BEAT_EVALUATOR);
  });

  it("supports custom TargetOutcomeEvaluator (e.g., nat 20 auto-hit)", () => {
    const attackEval: TargetOutcomeEvaluator = {
      evaluate: (roll, ac) =>
        roll.rawD20 === 20 ? true : roll.rawD20 === 1 ? false : roll.total >= ac,
    };
    const test = d20Test();
    const outcome = new RolledTargetOutcome(test, 25, rollD20Test(test, fixedRng(20)), attackEval);
    expect(outcome.margin).toBe(-5);
    expect(outcome.succeeded).toBe(true);
  });

  it("preserves post-roll overrides across withResult updates", () => {
    const test = d20Test();
    const failed = new RolledTargetOutcome(test, 15, rollD20Test(test, fixedRng(10)));
    const overridden = failed.withOverride(true, "Legendary Resistance");
    const updated = overridden.withResult(rollD20Test(test, fixedRng(8)));
    expect(overridden.naturalSucceeded).toBe(false);
    expect(overridden.override).toEqual({ succeeded: true, source: "Legendary Resistance" });
    expect(updated.succeeded).toBe(true);
    expect(updated.margin).toBe(-7);
  });

  it("models skipped target outcomes and supports override", () => {
    const test = d20Test().plus(2);
    const skipped = new SkippedTargetOutcome(test, 15, {
      succeeded: false,
      source: "Voluntary Failure",
    });
    expect(skipped).toBeInstanceOf(TargetTestOutcome);
    expect(skipped.rolled).toBe(false);
    expect(skipped.succeeded).toBe(false);
    expect(skipped.source).toBe("Voluntary Failure");

    const overridden = skipped.withOverride(true, "Legendary Resistance");
    expect(overridden.naturalSucceeded).toBe(false);
    expect(overridden.succeeded).toBe(true);
  });

  it("promotes a skipped target outcome to rolled while preserving overrides", () => {
    const test = d20Test().plus(2);
    const skipped = new SkippedTargetOutcome(test, 15, { succeeded: false }).withOverride(
      true,
      "Override",
    );
    const promoted = skipped.withResult(rollD20Test(test, fixedRng(10)));
    expect(promoted).toBeInstanceOf(RolledTargetOutcome);
    expect(promoted.margin).toBe(-3);
    expect(promoted.succeeded).toBe(true);
  });

  it("rejects non-integer target in RolledTargetOutcome", () => {
    const test = d20Test();
    expect(() => new RolledTargetOutcome(test, 12.5, rollD20Test(test, fixedRng(10)))).toThrow(
      RangeError,
    );
  });

  it("rejects NaN target in SkippedTargetOutcome", () => {
    expect(() => new SkippedTargetOutcome(d20Test(), NaN, { succeeded: false })).toThrow(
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
