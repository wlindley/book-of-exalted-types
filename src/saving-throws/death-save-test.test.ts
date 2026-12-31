import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver, RolledTargetOutcome, SkippedTargetOutcome } from "../d20-test/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_SAVES,
  DEATH_SAVE,
  DEATH_SAVE_DC,
  DeathSaveEvaluator,
  DeathSavingThrow,
  SavingThrowProfile,
  deathSavingThrow,
  savingThrows,
} from "./index.js";

describe("DeathSaveEvaluator", () => {
  it("defaults criticalSuccessFace to 20 and freezes the evaluator", () => {
    const evaluator = new DeathSaveEvaluator();
    expect(Object.isFrozen(evaluator)).toBe(true);
    expect(evaluator.kind).toBe("death-save");
    expect(evaluator.criticalSuccessFace).toBe(20);
  });

  it("serializes kind and criticalSuccessFace cleanly to JSON", () => {
    expect(JSON.parse(JSON.stringify(new DeathSaveEvaluator(18)))).toEqual({
      kind: "death-save",
      criticalSuccessFace: 18,
    });
  });

  it("always fails on natural 1 even when modifiers push total >= DC", () => {
    const evaluator = new DeathSaveEvaluator();
    expect(evaluator.evaluate({ rawD20: 1, total: 15 }, DEATH_SAVE_DC)).toBe(false);
  });

  it("always succeeds on natural 20 or configured criticalSuccessFace even when total < DC", () => {
    expect(new DeathSaveEvaluator().evaluate({ rawD20: 20, total: 5 }, DEATH_SAVE_DC)).toBe(true);
    expect(new DeathSaveEvaluator(18).evaluate({ rawD20: 18, total: 5 }, DEATH_SAVE_DC)).toBe(true);
    expect(new DeathSaveEvaluator(18).evaluate({ rawD20: 17, total: 9 }, DEATH_SAVE_DC)).toBe(false);
  });

  it("uses meet-or-beat against target for non-critical faces", () => {
    const evaluator = new DeathSaveEvaluator();
    expect(evaluator.evaluate({ rawD20: 10, total: 10 }, DEATH_SAVE_DC)).toBe(true);
    expect(evaluator.evaluate({ rawD20: 9, total: 9 }, DEATH_SAVE_DC)).toBe(false);
  });

  it.each([1, 0, 21, 18.5])("throws RangeError for invalid criticalSuccessFace %s", (face) => {
    expect(() => new DeathSaveEvaluator(face)).toThrow(RangeError);
  });
});

describe("DeathSavingThrow and SavingThrowProfile", () => {
  it("builds DeathSavingThrowContext and embeds DeathSaveEvaluator with lowest configured critical face", () => {
    const profile = new SavingThrowProfile({
      savingThrows: savingThrows()
        .withProficiency(DEATH_SAVE)
        .withDeathSaveCriticalFace(19, "Boon")
        .withDeathSaveCriticalFace(18, "Defy Death"),
    });

    const test = profile.d20Test(deathSavingThrow());
    expect(test.context).toEqual({
      kind: "saving-throw",
      saveKind: "death",
      proficient: true,
      criticalSuccessFace: 18,
    });
    expect(test.evaluator).toBeInstanceOf(DeathSaveEvaluator);
    expect((test.evaluator as DeathSaveEvaluator).criticalSuccessFace).toBe(18);
  });

  it("applies ALL_SAVES and DEATH_SAVE bonuses while ignoring ability scores and ability-scoped bonuses", () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.CON]: 20 }),
      proficiencyBonus: new ProficiencyBonus(5),
      savingThrows: savingThrows()
        .withProficiency(ALL_SAVES)
        .plus(ALL_SAVES, 4, "Ally's Aura of Protection")
        .plus(DEATH_SAVE, 1, "Periapt")
        .plus(Ability.CON, 3, "Ignored CON Bonus"),
    });

    const test = profile.d20Test(deathSavingThrow());
    expect(test.modifiers).toEqual([
      { kind: "flat", value: 5, source: "Proficiency" },
      { kind: "flat", value: 4, source: "Ally's Aura of Protection" },
      { kind: "flat", value: 1, source: "Periapt" },
    ]);
  });

  it("fails on natural 1 even when ALL_SAVES bonuses push total >= DEATH_SAVE_DC", async () => {
    const profile = new SavingThrowProfile({
      proficiencyBonus: new ProficiencyBonus(5),
      savingThrows: savingThrows()
        .withProficiency(ALL_SAVES)
        .plus(ALL_SAVES, 4, "Ally's Aura of Protection"),
    });

    const outcome = await new D20TestResolver(sequenceRng([1])).resolveAgainst(
      profile.d20Test(deathSavingThrow()),
      DEATH_SAVE_DC,
    );
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.total).toBe(10);
    expect(outcome.succeeded).toBe(false);
  });

  it("applies DEATH_SAVE advantage by keeping the higher of unequal rolls", async () => {
    const profile = new SavingThrowProfile({
      savingThrows: savingThrows().withAdvantage(DEATH_SAVE, "Defy Death"),
    });
    const outcome = await new D20TestResolver(sequenceRng([3, 14])).resolveAgainst(
      profile.d20Test(deathSavingThrow()),
      DEATH_SAVE_DC,
    );
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.rawD20).toBe(14);
  });

  it("rolls death saving throws normally when abilities are omitted from the profile", async () => {
    const test = new SavingThrowProfile({}).d20Test(deathSavingThrow());
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(test, DEATH_SAVE_DC);
    expect(outcome.rolled).toBe(true);
    expect(outcome.succeeded).toBe(true);
  });

  it("returns the same frozen instance when DeathSavingThrow.withVoluntaryFailure source is unchanged", () => {
    const prompt = deathSavingThrow().withVoluntaryFailure("Gives up");
    expect(prompt).toBeInstanceOf(DeathSavingThrow);
    expect(Object.isFrozen(prompt)).toBe(true);
    expect(prompt.withVoluntaryFailure("Gives up")).toBe(prompt);
  });

  it("returns a new frozen instance when DeathSavingThrow.withVoluntaryFailure source changes", () => {
    const withSource = deathSavingThrow().withVoluntaryFailure("Gives up");
    const withoutSource = withSource.withVoluntaryFailure();
    expect(withoutSource).not.toBe(withSource);
    expect(Object.isFrozen(withoutSource)).toBe(true);
    expect(withoutSource.voluntaryFailure).toEqual({});
  });

  it("serializes DeathSavingThrow with voluntaryFailure cleanly to JSON", () => {
    const prompt = deathSavingThrow().withVoluntaryFailure("Gives up");
    expect(JSON.parse(JSON.stringify(prompt))).toEqual({
      kind: "death",
      voluntaryFailure: { source: "Gives up" },
    });
  });

  it("short-circuits DeathSavingThrow resolution when voluntaryFailure is set", async () => {
    const prompt = deathSavingThrow().withVoluntaryFailure("Gives up");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(
      new SavingThrowProfile({}).d20Test(prompt),
      DEATH_SAVE_DC,
    );
    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "Gives up",
    });
  });
});
