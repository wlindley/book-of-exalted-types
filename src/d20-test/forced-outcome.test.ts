import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ContestBeforeRollEvent,
  D20Test,
  D20TestResolver,
  SkippedAfterRollEvent,
  SkippedOpposedOutcome,
  SkippedTargetOutcome,
  d20Test,
  type D20TestInit,
} from "./index.js";

describe("D20Test forcedOutcome", () => {
  it("defaults forcedOutcome to undefined", () => {
    expect(d20Test().forcedOutcome).toBeUndefined();
  });

  it("sets a frozen forcedOutcome immutably via withForcedOutcome while preserving fields", () => {
    const base = d20Test({ actorId: "a1" }).plus(3, "Dexterity").withFixedD20(12, "Portent");
    const forced = base.withForcedOutcome(false, "No dexterity score");

    expect(forced).not.toBe(base);
    expect(base.forcedOutcome).toBeUndefined();
    expect(forced.forcedOutcome).toEqual({ succeeded: false, source: "No dexterity score" });
    expect(forced.forcedOutcome).toBeDefined();
    expect(Object.isFrozen(forced.forcedOutcome)).toBe(true);
    expect(forced.modifiers).toHaveLength(1);
    expect(forced.fixedD20).toEqual({ value: 12, source: "Portent" });
  });

  it("preserves forcedOutcome across subsequent builder updates", () => {
    const forced = d20Test().withForcedOutcome(false, "Chose to fail");
    const updated = forced.plus(2, "Bless");

    expect(updated.forcedOutcome).toEqual({ succeeded: false, source: "Chose to fail" });
    expect(updated.modifiers).toHaveLength(1);
  });

  it("omits source when withForcedOutcome is called without a source", () => {
    const test = d20Test().withForcedOutcome(true);

    expect(test.forcedOutcome).toEqual({ succeeded: true });
    expect("source" in (test.forcedOutcome ?? {})).toBe(false);
  });

  it("short-circuits resolveAgainst to SkippedTargetOutcome without rolling on forced failure", async () => {
    const test = d20Test().withForcedOutcome(false, "Chose to fail");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(test, 15);

    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.naturalSucceeded).toBe(false);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "Chose to fail",
    });
  });

  it("short-circuits resolveAgainst to SkippedTargetOutcome without rolling on forced success", async () => {
    const test = d20Test().withForcedOutcome(true, "Automatic success");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(test, 20);

    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.naturalSucceeded).toBe(true);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: true,
      source: "Automatic success",
    });
  });

  it("lets a beforeRoll short-circuit take precedence over test.forcedOutcome", async () => {
    const test = d20Test().withForcedOutcome(false, "Chose to fail");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(test, 15, {
      interceptors: [
        { beforeRoll: (e) => (e instanceof ContestBeforeRollEvent ? e.succeed("Divine") : undefined) },
      ],
    });

    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: true,
      source: "Divine",
    });
  });

  it("honors forcedOutcome added by a beforeRoll interceptor", async () => {
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(d20Test(), 15, {
      interceptors: [{ beforeRoll: (e) => e.test.withForcedOutcome(false, "Paralyzed") }],
    });

    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "Paralyzed",
    });
  });

  it("fires SkippedAfterRollEvent and allows afterEvaluate override on forcedOutcome", async () => {
    const seen: string[] = [];
    const test = d20Test().withForcedOutcome(false, "Paralyzed");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(test, 15, {
      interceptors: [
        {
          afterRoll: (e) => {
            seen.push(e instanceof SkippedAfterRollEvent ? "afterRoll:skipped" : "afterRoll:rolled");
          },
          afterEvaluate: (e) => e.outcome.withOverride(true, "Legendary Resistance"),
        },
      ],
    });

    expect(seen).toEqual(["afterRoll:skipped"]);
    expect(outcome.rolled).toBe(false);
    expect(outcome.naturalSucceeded).toBe(false);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "Paralyzed",
    });
    expect(outcome.override).toEqual({ succeeded: true, source: "Legendary Resistance" });
  });

  it("short-circuits resolveOpposed on initiator forcedOutcome without rolling opponent", async () => {
    const initiator = d20Test().withForcedOutcome(false, "Blinded");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveOpposed(initiator, d20Test());

    expect(outcome).toBeInstanceOf(SkippedOpposedOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedOpposedOutcome).forced).toEqual({
      succeeded: false,
      source: "Blinded",
    });
  });

  it("flips polarity in resolveOpposed when opponent has forcedOutcome", async () => {
    const opponent = d20Test().withForcedOutcome(false, "Unconscious");
    const outcome = await new D20TestResolver(sequenceRng([11])).resolveOpposed(d20Test(), opponent);

    expect(outcome).toBeInstanceOf(SkippedOpposedOutcome);
    expect(outcome.rolled).toBe(false);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as SkippedOpposedOutcome).forced).toEqual({
      succeeded: true,
      source: "Unconscious",
    });
  });

  it("throws TypeError when resolving a standalone D20Test with forcedOutcome", async () => {
    const test = d20Test().withForcedOutcome(false, "Chose to fail");

    await expect(new D20TestResolver(sequenceRng([])).resolve(test)).rejects.toThrow(TypeError);
  });

  it("throws TypeError when a beforeRoll interceptor adds forcedOutcome to a standalone D20Test", async () => {
    await expect(
      new D20TestResolver(sequenceRng([])).resolve(d20Test(), {
        interceptors: [{ beforeRoll: (e) => e.test.withForcedOutcome(false, "Blocked") }],
      }),
    ).rejects.toThrow(TypeError);
  });

  it("round-trips forcedOutcome cleanly through JSON serialization", () => {
    const test = d20Test({ actorId: "a1" }).withForcedOutcome(false, "Chose to fail");
    const parsed = JSON.parse(JSON.stringify(test)) as D20TestInit<{ actorId: string }>;

    expect(parsed.forcedOutcome).toEqual({ succeeded: false, source: "Chose to fail" });
    expect(new D20Test(parsed)).toEqual(test);
  });
});
