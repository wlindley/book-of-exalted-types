import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { D20TestResolver, SkippedTargetOutcome } from "../d20-test/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import { AbilitySavingThrow, SavingThrowProfile, savingThrow } from "./index.js";

describe("AbilitySavingThrow.withVoluntaryFailure", () => {
  it("short-circuits a saving throw with default source when source is omitted", async () => {
    const profile = new SavingThrowProfile({ abilities: abilityScores({ [Ability.CHA]: 18 }) });
    const prompt = savingThrow(Ability.CHA).withVoluntaryFailure();
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(
      profile.d20Test(prompt),
      10,
    );

    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "Chose to fail",
    });
  });

  it("short-circuits a saving throw with a custom voluntary failure source", async () => {
    const profile = new SavingThrowProfile({ abilities: abilityScores({ [Ability.CHA]: 18 }) });
    const prompt = savingThrow(Ability.CHA).withVoluntaryFailure("Willing target of Teleport");
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(
      profile.d20Test(prompt),
      10,
    );

    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(outcome.succeeded).toBe(false);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "Willing target of Teleport",
    });
  });

  it("returns the same frozen instance when withVoluntaryFailure source is unchanged", () => {
    const prompt = savingThrow(Ability.WIS).withVoluntaryFailure("Willing");
    expect(Object.isFrozen(prompt)).toBe(true);
    expect(prompt.voluntaryFailure).toBeDefined();
    expect(Object.isFrozen(prompt.voluntaryFailure)).toBe(true);
    expect(prompt.withVoluntaryFailure("Willing")).toBe(prompt);
  });

  it("returns a new frozen instance when withVoluntaryFailure source changes", () => {
    const withSource = savingThrow(Ability.WIS).withVoluntaryFailure("Willing");
    const withoutSource = withSource.withVoluntaryFailure();
    expect(withoutSource).not.toBe(withSource);
    expect(Object.isFrozen(withoutSource)).toBe(true);
    expect(withoutSource.voluntaryFailure).toEqual({});
  });

  it("gives missing ability score precedence over voluntary failure", async () => {
    const door = new SavingThrowProfile({});
    const test = door.d20Test(savingThrow(Ability.DEX).withVoluntaryFailure("Ignored"));
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(test, 5);

    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(test.modifiers).toEqual([]);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({
      succeeded: false,
      source: "No dexterity score",
    });
  });

  it("serializes AbilitySavingThrow with voluntaryFailure cleanly to JSON", () => {
    const prompt = new AbilitySavingThrow(Ability.CON, { source: "Willing" });
    expect(JSON.parse(JSON.stringify(prompt))).toEqual({
      kind: "ability",
      ability: "constitution",
      voluntaryFailure: { source: "Willing" },
    });
  });
});
