import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20TestResolver,
  OpposedTestOutcome,
  RolledOpposedOutcome,
  d20Test,
} from "./index.js";

describe("d20-test opposed resolution end-to-end", () => {
  it("resolves two unrolled tests favoring initiator on ties (meets-it-beats-it)", async () => {
    const resolver = new D20TestResolver(sequenceRng([10, 8]));
    const outcome = await resolver.resolveOpposed(d20Test().plus(3), d20Test().plus(5));
    expect(outcome).toBeInstanceOf(OpposedTestOutcome);
    expect(outcome).toBeInstanceOf(RolledOpposedOutcome);
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledOpposedOutcome).margin).toBe(0);
    expect(outcome.succeeded).toBe(true);
    expect(outcome.isInitiatorPreRolled).toBe(false);
    expect(outcome.isOpponentPreRolled).toBe(false);
  });

  it("supports rolling initiator against an already-rolled opponent result", async () => {
    const resolver = new D20TestResolver(sequenceRng([14, 12]));
    const preStealth = await resolver.resolve(d20Test("stealth").plus(2));
    const outcome = await resolver.resolveOpposed(d20Test("perception").plus(1), preStealth);
    expect(outcome.isInitiatorPreRolled).toBe(false);
    expect(outcome.isOpponentPreRolled).toBe(true);
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledOpposedOutcome<string>).margin).toBe(-3);
    expect(outcome.succeeded).toBe(false);
  });

  it("supports an already-rolled initiator against an unrolled opponent", async () => {
    const resolver = new D20TestResolver(sequenceRng([15, 10]));
    const preInit = await resolver.resolve(d20Test("init"));
    const outcome = await resolver.resolveOpposed(preInit, d20Test("opp"));
    expect(outcome.isInitiatorPreRolled).toBe(true);
    expect(outcome.isOpponentPreRolled).toBe(false);
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledOpposedOutcome<string>).margin).toBe(5);
    expect(outcome.succeeded).toBe(true);
  });

  it("supports comparing two already-rolled results without consuming RNG", async () => {
    const resolver = new D20TestResolver(sequenceRng([15, 12]));
    const preInit = await resolver.resolve(d20Test("init"));
    const preOpp = await resolver.resolve(d20Test("opp"));
    const outcome = await new D20TestResolver(sequenceRng([])).resolveOpposed(preInit, preOpp);
    expect(outcome.isInitiatorPreRolled).toBe(true);
    expect(outcome.isOpponentPreRolled).toBe(true);
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledOpposedOutcome<string>).margin).toBe(3);
    expect(outcome.succeeded).toBe(true);
  });

  it("recomputes outcome on withOpponent and withInitiator without mutating inputs", async () => {
    const resolver = new D20TestResolver(sequenceRng([10, 8]));
    const tied = await resolver.resolveOpposed(d20Test().plus(3), d20Test().plus(5));
    expect(tied.rolled).toBe(true);
    const rolled = tied as RolledOpposedOutcome;
    const losing = rolled.withOpponent(rolled.opponent.plus(2, "Situational"));
    const recovered = losing.withInitiator(rolled.initiator.plus(4, "Bardic Inspiration"));
    expect(rolled.margin).toBe(0);
    expect(losing.margin).toBe(-2);
    expect(losing.succeeded).toBe(false);
    expect(recovered.margin).toBe(2);
    expect(recovered.succeeded).toBe(true);
  });

  it("supports post-roll overrides on opposed outcomes", async () => {
    const outcome = await new D20TestResolver(sequenceRng([8, 15])).resolveOpposed(
      d20Test(),
      d20Test(),
    );
    const overridden = outcome.withOverride(true, "Legendary Resistance");
    expect(overridden.naturalSucceeded).toBe(false);
    expect(overridden.succeeded).toBe(true);
    expect(overridden.override).toEqual({ succeeded: true, source: "Legendary Resistance" });
  });

  it("supports per-call rng override in resolveOpposed", async () => {
    const resolver = new D20TestResolver();
    const outcome = await resolver.resolveOpposed(d20Test(), d20Test(), {
      rng: sequenceRng([15, 8]),
    });
    expect(outcome.succeeded).toBe(true);
  });

  it("rejects runtime null rng in resolveOpposed", async () => {
    const resolver = new D20TestResolver(sequenceRng([15, 8]));
    await expect(
      resolver.resolveOpposed(d20Test(), d20Test(), { rng: null as never }),
    ).rejects.toThrow(TypeError);
  });

  it("rejects runtime null options in resolveOpposed", async () => {
    const resolver = new D20TestResolver(sequenceRng([15, 8]));
    await expect(
      resolver.resolveOpposed(d20Test(), d20Test(), null as never),
    ).rejects.toThrow(TypeError);
  });

  it("serializes RolledOpposedOutcome cleanly to JSON", async () => {
    const outcome = await new D20TestResolver(sequenceRng([14, 10])).resolveOpposed(
      d20Test({ actorId: "rogue" }).plus(4, "Stealth"),
      d20Test({ actorId: "guard" }).plus(2, "Perception"),
    );

    expect(JSON.parse(JSON.stringify(outcome))).toEqual({
      kind: "opposed",
      rolled: true,
      isInitiatorPreRolled: false,
      isOpponentPreRolled: false,
      initiator: {
        slots: [{ steps: [{ kind: "initial", value: 14 }] }],
        selectionPolicy: { kind: "single", dieCount: 1 },
        modifiers: [{ kind: "flat", value: 4, source: "Stealth" }],
        context: { actorId: "rogue" },
      },
      opponent: {
        slots: [{ steps: [{ kind: "initial", value: 10 }] }],
        selectionPolicy: { kind: "single", dieCount: 1 },
        modifiers: [{ kind: "flat", value: 2, source: "Perception" }],
        context: { actorId: "guard" },
      },
    });
  });
});
