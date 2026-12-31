import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { D20TestResolver, RolledTargetOutcome } from "../d20-test/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_SAVES,
  SavingThrowProfile,
  SavingThrows,
  savingThrow,
  savingThrows,
  type SavingThrowsInit,
} from "./index.js";

function populatedSavingThrows(): SavingThrows {
  return savingThrows()
    .withProficiency([Ability.WIS, ALL_SAVES])
    .withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1 })
    .plus(ALL_SAVES, 1, "Cloak")
    .withAdvantage(Ability.WIS, "Adv")
    .withDisadvantage(Ability.DEX, "Disadv")
    .withFloor(ALL_SAVES, 10, "Floor");
}

describe("SavingThrows advantage and disadvantage", () => {
  it("applies batched advantage sources (e.g. Gnomish Cunning) only to matching saves", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores(),
      savingThrows: savingThrows().withAdvantage(
        [Ability.INT, Ability.WIS, Ability.CHA],
        "Gnomish Cunning",
      ),
    });

    const wisTest = profile.d20Test(savingThrow(Ability.WIS));
    const wisOutcome = await new D20TestResolver(sequenceRng([4, 17])).resolveAgainst(wisTest, 15);
    expect(wisOutcome).toBeInstanceOf(RolledTargetOutcome);
    expect(wisTest.hasAdvantage).toBe(true);
    expect((wisOutcome as RolledTargetOutcome).result.rawD20).toBe(17);
    expect(profile.d20Test(savingThrow(Ability.STR)).hasAdvantage).toBe(false);
    expect(profile.d20Test(savingThrow(Ability.DEX)).hasAdvantage).toBe(false);
    expect(profile.d20Test(savingThrow(Ability.CON)).hasAdvantage).toBe(false);
  });

  it("applies single and ALL_SAVES disadvantage sources across matching saves", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores(),
      savingThrows: savingThrows()
        .withDisadvantage(Ability.DEX, "Heavy Load")
        .withDisadvantage(ALL_SAVES, "Doomed"),
    });

    const dexTest = profile.d20Test(savingThrow(Ability.DEX));
    const dexOutcome = await new D20TestResolver(sequenceRng([17, 4])).resolveAgainst(dexTest, 10);
    expect(dexOutcome).toBeInstanceOf(RolledTargetOutcome);
    expect(dexTest.hasDisadvantage).toBe(true);
    expect(dexTest.disadvantageSources).toHaveLength(2);
    expect((dexOutcome as RolledTargetOutcome).result.rawD20).toBe(4);
    expect(profile.d20Test(savingThrow(Ability.WIS)).disadvantageSources).toHaveLength(1);
  });

  it("cancels advantage and disadvantage into a straight roll while retaining both sources", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores(),
      savingThrows: savingThrows()
        .withAdvantage(ALL_SAVES, "Blessing")
        .withDisadvantage([Ability.DEX, Ability.CON], "Curse"),
    });

    const test = profile.d20Test(savingThrow(Ability.DEX));
    const outcome = await new D20TestResolver(sequenceRng([12])).resolveAgainst(test, 12);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect(test.hasAdvantage).toBe(false);
    expect(test.hasDisadvantage).toBe(false);
    expect(test.advantageSources).toHaveLength(1);
    expect(test.disadvantageSources).toHaveLength(1);
    expect((outcome as RolledTargetOutcome).result.slots).toHaveLength(1);
    expect(outcome.succeeded).toBe(true);
  });

  it("returns the same frozen instance when withAdvantage receives an empty array", () => {
    const base = savingThrows().withProficiency(Ability.WIS);
    expect(Object.isFrozen(base)).toBe(true);
    expect(base.withAdvantage([], "Unused")).toBe(base);
  });

  it("returns the same frozen instance when withDisadvantage receives an empty array", () => {
    const base = savingThrows().withProficiency(Ability.WIS);
    expect(Object.isFrozen(base)).toBe(true);
    expect(base.withDisadvantage([], "Unused")).toBe(base);
  });

  it("silently deduplicates repeated scopes in withAdvantage array", () => {
    const saves = savingThrows().withAdvantage([Ability.WIS, Ability.WIS], "Dup");
    expect(saves.advantageSources).toEqual([{ scope: Ability.WIS, source: "Dup" }]);
  });

  it("silently deduplicates repeated scopes in withDisadvantage array", () => {
    const saves = savingThrows().withDisadvantage([ALL_SAVES, ALL_SAVES], "Dup");
    expect(saves.disadvantageSources).toEqual([{ scope: ALL_SAVES, source: "Dup" }]);
  });

  it("preserves all other fields across withAdvantage", () => {
    const updated = populatedSavingThrows().withAdvantage(Ability.CON, "Adv2");
    expect(updated.proficiencies).toEqual([Ability.WIS]);
    expect(updated.allSavesProficient).toBe(true);
    expect(updated.abilityBonuses).toHaveLength(1);
    expect(updated.flatBonuses).toHaveLength(1);
    expect(updated.advantageSources).toHaveLength(2);
    expect(updated.disadvantageSources).toHaveLength(1);
    expect(updated.floors).toHaveLength(1);
  });

  it("preserves all other fields across withDisadvantage", () => {
    const updated = populatedSavingThrows().withDisadvantage(Ability.STR, "Disadv2");
    expect(updated.proficiencies).toEqual([Ability.WIS]);
    expect(updated.allSavesProficient).toBe(true);
    expect(updated.abilityBonuses).toHaveLength(1);
    expect(updated.flatBonuses).toHaveLength(1);
    expect(updated.advantageSources).toHaveLength(1);
    expect(updated.disadvantageSources).toHaveLength(2);
    expect(updated.floors).toHaveLength(1);
  });

  it("round-trips advantage and disadvantage sources cleanly through JSON serialization", () => {
    const original = savingThrows()
      .withAdvantage(Ability.WIS)
      .withDisadvantage(Ability.DEX, "Restrained");
    const parsed = JSON.parse(JSON.stringify(original)) as SavingThrowsInit;
    expect(new SavingThrows(parsed)).toEqual(original);
  });
});
