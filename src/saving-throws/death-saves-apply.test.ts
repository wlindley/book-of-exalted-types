import { describe, expect, it } from "vitest";
import { D20TestResolver } from "../d20-test/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  DEATH_SAVE_DC,
  DeathSaveEffect,
  DeathSaveStatus,
  DeathSaveTransition,
  DeathSaves,
  SavingThrowProfile,
  deathSaves,
  deathSavingThrow,
  savingThrows,
  type DeathSavingThrow,
  type SavingThrows,
} from "./index.js";

interface RollDeathSaveOptions {
  readonly rolls: readonly number[];
  readonly saves?: SavingThrows;
  readonly prompt?: DeathSavingThrow;
  readonly override?: { readonly succeeded: boolean; readonly source?: string };
}

async function rollDeathSave({
  rolls,
  saves = savingThrows(),
  prompt = deathSavingThrow(),
  override,
}: RollDeathSaveOptions) {
  const profile = new SavingThrowProfile({ savingThrows: saves });
  const resolver = new D20TestResolver(sequenceRng(rolls));
  return resolver.resolveAgainst(profile.d20Test(prompt), DEATH_SAVE_DC, {
    ...(override !== undefined
      ? {
          interceptors: [
            { afterEvaluate: (e) => e.outcome.withOverride(override.succeeded, override.source) },
          ],
        }
      : {}),
  });
}

describe("DeathSaves.applySave", () => {
  it("records a success and increments successes on a passing save", async () => {
    const outcome = await rollDeathSave({ rolls: [10] });
    const step = deathSaves().applySave(outcome);

    expect(step).toBeInstanceOf(DeathSaveTransition);
    expect(step.previous).toBe(deathSaves());
    expect(step.outcome).toBe(outcome);
    expect(step.effect).toBe(DeathSaveEffect.SUCCESS);
    expect(step.successesAdded).toBe(1);
    expect(step.failuresAdded).toBe(0);
    expect(step.hitPointsRegained).toBe(0);
    expect(step.next).toEqual(new DeathSaves({ successes: 1, failures: 0 }));
  });

  it("returns a frozen, JSON-serializable DeathSaveTransition including outcome and states", async () => {
    const outcome = await rollDeathSave({ rolls: [10] });
    const step = deathSaves().applySave(outcome);

    expect(Object.isFrozen(step)).toBe(true);
    expect(JSON.parse(JSON.stringify(step))).toEqual({
      outcome: JSON.parse(JSON.stringify(outcome)),
      effect: DeathSaveEffect.SUCCESS,
      previous: { status: DeathSaveStatus.DYING, successes: 0, failures: 0 },
      next: { status: DeathSaveStatus.DYING, successes: 1, failures: 0 },
    });
  });

  it("stabilizes at 3 successes and resets tallies to 0/0", async () => {
    const step = new DeathSaves({ successes: 2, failures: 1 }).applySave(
      await rollDeathSave({ rolls: [12] }),
    );
    expect(step.effect).toBe(DeathSaveEffect.SUCCESS);
    expect(step.next).toEqual(new DeathSaves({ status: DeathSaveStatus.STABLE }));
  });

  it("adds 1 failure on a normal failed save", async () => {
    const step = deathSaves().applySave(await rollDeathSave({ rolls: [9] }));
    expect(step.effect).toBe(DeathSaveEffect.FAILURE);
    expect(step.successesAdded).toBe(0);
    expect(step.failuresAdded).toBe(1);
    expect(step.hitPointsRegained).toBe(0);
    expect(step.next).toEqual(new DeathSaves({ successes: 0, failures: 1 }));
  });

  it("adds 2 failures on a non-lethal natural 1 while remaining DYING", async () => {
    const step = deathSaves().applySave(await rollDeathSave({ rolls: [1] }));
    expect(step.effect).toBe(DeathSaveEffect.CRITICAL_FAILURE);
    expect(step.failuresAdded).toBe(2);
    expect(step.next).toEqual(new DeathSaves({ successes: 0, failures: 2 }));
  });

  it("transitions to DEAD and clamps failures at 3 on a lethal natural 1", async () => {
    const step = new DeathSaves({ successes: 1, failures: 2 }).applySave(
      await rollDeathSave({ rolls: [1] }),
    );
    expect(step.effect).toBe(DeathSaveEffect.CRITICAL_FAILURE);
    expect(step.failuresAdded).toBe(2);
    expect(step.next).toEqual(new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 1 }));
    expect(step.next.failures).toBe(3);
  });

  it("regains 1 HP and resets tallies on a standard natural 20", async () => {
    const step = new DeathSaves({ successes: 1, failures: 1 }).applySave(
      await rollDeathSave({ rolls: [20] }),
    );
    expect(step.effect).toBe(DeathSaveEffect.REGAINED_HIT_POINT);
    expect(step.successesAdded).toBe(0);
    expect(step.failuresAdded).toBe(0);
    expect(step.hitPointsRegained).toBe(1);
    expect(step.next).toBe(deathSaves());
  });

  it("regains 1 HP on a configured DeathSaveEvaluator criticalSuccessFace", async () => {
    const championSaves = savingThrows().withDeathSaveCriticalFace(18, "Defy Death");
    const step = new DeathSaves({ successes: 1, failures: 2 }).applySave(
      await rollDeathSave({ rolls: [18], saves: championSaves }),
    );
    expect(step.effect).toBe(DeathSaveEffect.REGAINED_HIT_POINT);
    expect(step.hitPointsRegained).toBe(1);
    expect(step.next).toBe(deathSaves());
  });

  it("falls back to natural 20 for critical success when outcome uses a custom evaluator", async () => {
    const plainOutcome = await new D20TestResolver(sequenceRng([20])).resolveAgainst(
      new SavingThrowProfile({}).d20Test(deathSavingThrow()).withEvaluator({ evaluate: () => true }),
      DEATH_SAVE_DC,
    );
    expect(deathSaves().applySave(plainOutcome).effect).toBe(DeathSaveEffect.REGAINED_HIT_POINT);
  });

  it("records a single failure without critical triggers for a skipped voluntary failure", async () => {
    const step = deathSaves().applySave(
      await rollDeathSave({ rolls: [], prompt: deathSavingThrow().withVoluntaryFailure("Gives up") }),
    );
    expect(step.effect).toBe(DeathSaveEffect.FAILURE);
    expect(step.failuresAdded).toBe(1);
  });

  it("records a single success when a natural 1 is overridden to succeed", async () => {
    const step = deathSaves().applySave(
      await rollDeathSave({ rolls: [1], override: { succeeded: true, source: "Override" } }),
    );
    expect(step.effect).toBe(DeathSaveEffect.SUCCESS);
  });

  it("records a single failure when a natural 20 is overridden to fail", async () => {
    const step = deathSaves().applySave(
      await rollDeathSave({ rolls: [20], override: { succeeded: false, source: "Curse" } }),
    );
    expect(step.effect).toBe(DeathSaveEffect.FAILURE);
  });

  it.each([DeathSaveStatus.STABLE, DeathSaveStatus.DEAD])(
    "throws RangeError when applySave is called while %s",
    async (status) => {
      const outcome = await rollDeathSave({ rolls: [12] });
      expect(() => new DeathSaves({ status }).applySave(outcome)).toThrow(RangeError);
    },
  );
});
