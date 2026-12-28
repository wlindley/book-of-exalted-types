import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20TestOutcome,
  D20TestResolver,
  MeetOrBeatEvaluator,
  RolledTargetOutcome,
  TargetTestOutcome,
  d20Test,
  type TargetOutcomeEvaluator,
} from "./index.js";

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
    expect((outcome as RolledTargetOutcome).margin).toBe(0);
    expect(outcome.naturalSucceeded).toBe(true);
    expect(outcome.succeeded).toBe(true);
  });

  it("fails when total is below target DC with negative margin", async () => {
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(
      d20Test().plus(2),
      15,
    );
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledTargetOutcome).margin).toBe(-3);
    expect(outcome.naturalSucceeded).toBe(false);
    expect(outcome.succeeded).toBe(false);
  });

  it("delegates success evaluation to a custom TargetOutcomeEvaluator", async () => {
    let seenTotal: number | undefined;
    let seenTarget: number | undefined;
    const alwaysSucceed: TargetOutcomeEvaluator = {
      evaluate(result, target) {
        seenTotal = result.total;
        seenTarget = target;
        return true;
      },
    };
    const forcedPass = await new D20TestResolver(sequenceRng([5])).resolveAgainst(
      d20Test(),
      25,
      { evaluator: alwaysSucceed },
    );
    expect(forcedPass.rolled).toBe(true);
    expect((forcedPass as RolledTargetOutcome).margin).toBe(-20);
    expect(forcedPass.succeeded).toBe(true);
    expect(seenTotal).toBe(5);
    expect(seenTarget).toBe(25);

    const alwaysFail: TargetOutcomeEvaluator = { evaluate: () => false };
    const forcedFail = await new D20TestResolver(sequenceRng([18])).resolveAgainst(
      d20Test().plus(5),
      10,
      { evaluator: alwaysFail },
    );
    expect(forcedFail.rolled).toBe(true);
    expect((forcedFail as RolledTargetOutcome).margin).toBe(13);
    expect(forcedFail.succeeded).toBe(false);
  });

  it("recomputes outcome on withResult", async () => {
    const failed = await new D20TestResolver(sequenceRng([10])).resolveAgainst(d20Test(), 15);
    expect(failed.rolled).toBe(true);
    const rolled = failed as RolledTargetOutcome;
    const boosted = rolled.withResult(rolled.result.plus(6, "Bardic Inspiration"));
    expect(boosted.margin).toBe(1);
    expect(boosted.succeeded).toBe(true);
  });

  it("preserves post-roll overrides across withResult updates", async () => {
    const failed = await new D20TestResolver(sequenceRng([10])).resolveAgainst(d20Test(), 15);
    expect(failed.rolled).toBe(true);
    const rolled = failed as RolledTargetOutcome;
    const overridden = rolled.withOverride(true, "Legendary Resistance");
    const lowered = overridden.withResult(rolled.result.minus(2));
    expect(overridden.naturalSucceeded).toBe(false);
    expect(overridden.override).toEqual({ succeeded: true, source: "Legendary Resistance" });
    expect(lowered.succeeded).toBe(true);
    expect(lowered.margin).toBe(-7);
  });

  it("supports unlabeled overrides", async () => {
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(d20Test(), 15);
    const overridden = outcome.withOverride(true);
    expect(overridden.override).toEqual({ succeeded: true });
    expect(overridden.succeeded).toBe(true);
  });

  it("supports per-call rng override in resolveAgainst", async () => {
    const resolver = new D20TestResolver();
    const outcome = await resolver.resolveAgainst(d20Test(), 15, { rng: sequenceRng([15]) });
    expect(outcome.succeeded).toBe(true);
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

  it("rejects runtime null rng in resolveAgainst", async () => {
    await expect(
      new D20TestResolver(sequenceRng([10])).resolveAgainst(d20Test(), 15, { rng: null as never }),
    ).rejects.toThrow(TypeError);
  });

  it("rejects runtime null evaluator in resolveAgainst", async () => {
    await expect(
      new D20TestResolver(sequenceRng([10])).resolveAgainst(d20Test(), 15, {
        evaluator: null as never,
      }),
    ).rejects.toThrow(TypeError);
  });

  it("rejects runtime null options in resolveAgainst", async () => {
    await expect(
      new D20TestResolver(sequenceRng([10])).resolveAgainst(d20Test(), 15, null as never),
    ).rejects.toThrow(TypeError);
  });

  it("serializes RolledTargetOutcome cleanly to JSON", async () => {
    const outcome = (
      await new D20TestResolver(sequenceRng([12])).resolveAgainst(
        d20Test({ actorId: "a1" }).plus(3, "Dexterity"),
        15,
      )
    ).withOverride(false, "Silvery Barbs");

    expect(JSON.parse(JSON.stringify(outcome))).toEqual({
      kind: "target",
      rolled: true,
      target: 15,
      evaluator: { kind: "meet-or-beat" },
      override: { succeeded: false, source: "Silvery Barbs" },
      test: {
        context: { actorId: "a1" },
        modifiers: [{ kind: "flat", value: 3, source: "Dexterity" }],
        advantageSources: [],
        disadvantageSources: [],
        floors: [],
        rerollRules: [],
      },
      result: {
        slots: [{ steps: [{ kind: "initial", value: 12 }] }],
        selectionPolicy: { kind: "single", dieCount: 1 },
        modifiers: [{ kind: "flat", value: 3, source: "Dexterity" }],
        context: { actorId: "a1" },
      },
    });
  });

  it("exposes frozen MeetOrBeatEvaluator matching meet-or-beat target rules", () => {
    const evaluator = new MeetOrBeatEvaluator();

    expect(Object.isFrozen(evaluator)).toBe(true);
    expect(evaluator.kind).toBe("meet-or-beat");
    expect(evaluator.evaluate({ rawD20: 10, total: 15 }, 15)).toBe(true);
    expect(evaluator.evaluate({ rawD20: 10, total: 16 }, 15)).toBe(true);
    expect(evaluator.evaluate({ rawD20: 10, total: 14 }, 15)).toBe(false);
  });
});
