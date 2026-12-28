import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { ALL_SAVES, SavingThrows, savingThrows, type SavingThrowsInit } from "./index.js";

describe("SavingThrows deathSaveCriticalFaces", () => {
  it("returns undefined for deathSaveCriticalFace when none are configured", () => {
    expect(savingThrows().deathSaveCriticalFace).toBeUndefined();
  });

  it("picks the first entry with the lowest minFace for deathSaveCriticalFace", () => {
    const saves = savingThrows()
      .withDeathSaveCriticalFace(19, "Boon")
      .withDeathSaveCriticalFace(18, "First 18")
      .withDeathSaveCriticalFace(18, "Second 18");
    expect(saves.deathSaveCriticalFace).toEqual({ minFace: 18, source: "First 18" });
  });

  it("round-trips deathSaveCriticalFaces cleanly through SavingThrows JSON serialization", () => {
    const original = savingThrows()
      .withDeathSaveCriticalFace(18, "Defy Death")
      .withDeathSaveCriticalFace(19);
    const parsed = JSON.parse(JSON.stringify(original)) as SavingThrowsInit;
    expect(new SavingThrows(parsed)).toEqual(original);
  });

  it("preserves all other SavingThrows fields across withDeathSaveCriticalFace", () => {
    const updated = savingThrows()
      .withProficiency([Ability.WIS, ALL_SAVES])
      .withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1 })
      .plus(ALL_SAVES, 1, "Cloak")
      .withAdvantage(Ability.WIS, "Adv")
      .withDisadvantage(Ability.DEX, "Disadv")
      .withFloor(ALL_SAVES, 10, "Floor")
      .withDeathSaveCriticalFace(18, "Defy Death");

    expect(updated.proficiencies).toEqual([Ability.WIS]);
    expect(updated.allSavesProficient).toBe(true);
    expect(updated.abilityBonuses).toHaveLength(1);
    expect(updated.flatBonuses).toHaveLength(1);
    expect(updated.advantageSources).toHaveLength(1);
    expect(updated.disadvantageSources).toHaveLength(1);
    expect(updated.floors).toHaveLength(1);
    expect(updated.deathSaveCriticalFaces).toEqual([{ minFace: 18, source: "Defy Death" }]);
  });

  it("preserves deathSaveCriticalFaces across other SavingThrows updates", () => {
    const base = savingThrows().withDeathSaveCriticalFace(18, "Defy Death");
    expect(base.plus(ALL_SAVES, 1, "Cloak").deathSaveCriticalFaces).toEqual([
      { minFace: 18, source: "Defy Death" },
    ]);
  });

  it.each([1, 21, 18.5])(
    "throws RangeError when withDeathSaveCriticalFace receives %s",
    (face) => {
      expect(() => savingThrows().withDeathSaveCriticalFace(face)).toThrow(RangeError);
    },
  );
});
