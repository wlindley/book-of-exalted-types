import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver, RolledTargetOutcome, SkippedTargetOutcome } from "../d20-test/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_SAVES,
  CONCENTRATION_SAVE,
  ConcentrationSavingThrow,
  SavingThrowProfile,
  concentrationSaveDc,
  concentrationSavingThrow,
  savingThrow,
  savingThrows,
} from "./index.js";

describe("concentrationSaveDc", () => {
  it.each([
    [1, 10],
    [19, 10],
    [20, 10],
    [21, 10],
    [22, 11],
    [25, 12],
    [59, 29],
    [60, 30],
    [100, 30],
    [Number.MAX_SAFE_INTEGER, 30],
  ])("computes SRD 5.2.1 concentration DC for damage %i -> %i", (damage, expected) => {
    expect(concentrationSaveDc(damage)).toBe(expected);
  });

  it.each([
    ["zero", 0],
    ["negative", -5],
    ["non-integer", 12.5],
    ["NaN", Number.NaN],
    ["unsafe integer", Number.MAX_SAFE_INTEGER + 1],
  ])("throws RangeError for %s damage", (_label, damage) => {
    expect(() => concentrationSaveDc(damage)).toThrow(RangeError);
  });
});

describe("ConcentrationSavingThrow and CONCENTRATION_SAVE scope", () => {
  it("inherits ALL_SAVES, CON, and CONCENTRATION_SAVE modifiers without leaking into general CON saves", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.CON]: 14, [Ability.INT]: 16, [Ability.CHA]: 14 }),
      proficiencyBonus: new ProficiencyBonus(3),
      savingThrows: savingThrows()
        .withProficiency(Ability.CON)
        .withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1, source: "Aura of Protection" })
        .withAbilityBonus(CONCENTRATION_SAVE, Ability.INT, { min: 1, source: "Bladesong" })
        .plus(Ability.CON, 1, "Amulet")
        .plus(CONCENTRATION_SAVE, 2, "Focus")
        .withAdvantage(CONCENTRATION_SAVE, "Eldritch Mind")
        .withFloor(CONCENTRATION_SAVE, 10, "Starry Form: Dragon"),
    });

    const concTest = profile.d20Test(concentrationSavingThrow());
    const concOutcome = await new D20TestResolver(sequenceRng([3, 8])).resolveAgainst(
      concTest,
      concentrationSaveDc(40),
    );
    expect(concTest.context).toEqual({
      kind: "saving-throw",
      saveKind: "ability",
      ability: Ability.CON,
      isConcentration: true,
      proficient: true,
    });
    expect(concTest.hasAdvantage).toBe(true);
    expect(concTest.floor).toEqual({ minValue: 10, source: "Starry Form: Dragon" });
    expect(concOutcome).toBeInstanceOf(RolledTargetOutcome);
    expect((concOutcome as RolledTargetOutcome).result.rawD20).toBe(8);
    expect((concOutcome as RolledTargetOutcome).result.total).toBe(23);
    expect(concOutcome.succeeded).toBe(true);

    const conTest = profile.d20Test(savingThrow(Ability.CON));
    expect(conTest.context.isConcentration).toBe(false);
    expect(conTest.hasAdvantage).toBe(false);
    expect(conTest.floor).toBeUndefined();
    const conOutcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(conTest, 18);
    expect(conOutcome).toBeInstanceOf(RolledTargetOutcome);
    expect((conOutcome as RolledTargetOutcome).result.total).toBe(18);
  });

  it("cancels CON advantage with CONCENTRATION_SAVE disadvantage (e.g. Mage Slayer)", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.CON]: 10 }),
      savingThrows: savingThrows()
        .withAdvantage(Ability.CON, "Hardy")
        .withDisadvantage(CONCENTRATION_SAVE, "Mage Slayer"),
    });

    const test = profile.d20Test(concentrationSavingThrow());
    const outcome = await new D20TestResolver(sequenceRng([11])).resolveAgainst(test, 10);
    expect(test.advantageSources).toHaveLength(1);
    expect(test.disadvantageSources).toHaveLength(1);
    expect(test.hasAdvantage).toBe(false);
    expect(test.hasDisadvantage).toBe(false);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.slots).toHaveLength(1);
    expect(outcome.succeeded).toBe(true);
  });

  it("inherits ALL_SAVES proficiency for CONCENTRATION_SAVE", () => {
    expect(savingThrows().withProficiency(ALL_SAVES).proficient(CONCENTRATION_SAVE)).toBe(true);
    expect(savingThrows().withProficiency(Ability.CON).proficient(CONCENTRATION_SAVE)).toBe(true);
    expect(savingThrows().withProficiency(Ability.WIS).proficient(CONCENTRATION_SAVE)).toBe(false);
  });

  it("auto-fails concentration saves when the subject lacks a Constitution score", async () => {
    const test = new SavingThrowProfile({}).d20Test(concentrationSavingThrow());
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(test, 10);

    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "No constitution score",
    });
  });

  it("supports voluntary failure and JSON serialization on ConcentrationSavingThrow", async () => {
    const prompt = concentrationSavingThrow().withVoluntaryFailure("Dropped spell");
    expect(prompt).toBeInstanceOf(ConcentrationSavingThrow);
    expect(prompt.withVoluntaryFailure("Dropped spell")).toBe(prompt);
    expect(prompt.withVoluntaryFailure()).not.toBe(prompt);
    expect(JSON.parse(JSON.stringify(prompt))).toEqual({
      kind: "concentration",
      ability: "constitution",
      voluntaryFailure: { source: "Dropped spell" },
    });

    const profile = new SavingThrowProfile({ abilities: abilityScores({ [Ability.CON]: 14 }) });
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(
      profile.d20Test(prompt),
      10,
    );
    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "Dropped spell",
    });
  });
});
