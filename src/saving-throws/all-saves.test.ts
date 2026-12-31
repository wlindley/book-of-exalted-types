import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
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

describe("ALL_SAVES proficiency", () => {
  it("defaults allSavesProficient to false", () => {
    expect(savingThrows().allSavesProficient).toBe(false);
  });

  it("grants proficiency in all ability saves via ALL_SAVES", async () => {
    const saves = savingThrows().withProficiency(ALL_SAVES);
    expect(saves.allSavesProficient).toBe(true);
    expect(saves.proficient(Ability.DEX)).toBe(true);

    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.DEX]: 12 }),
      proficiencyBonus: new ProficiencyBonus(5),
      savingThrows: saves,
    });
    const test = profile.d20Test(savingThrow(Ability.DEX));
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(test, 16);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.total).toBe(16);
    expect(outcome.succeeded).toBe(true);
    expect(test.context.proficient).toBe(true);
  });

  it("grants and revokes individual proficiencies alongside ALL_SAVES in one batched call", () => {
    const granted = savingThrows().withProficiency([Ability.CON, ALL_SAVES]);
    expect(granted.allSavesProficient).toBe(true);
    expect(granted.proficiencies).toEqual([Ability.CON]);

    const revoked = granted.withoutProficiency([Ability.CON, ALL_SAVES]);
    expect(revoked.allSavesProficient).toBe(false);
    expect(revoked.proficiencies).toEqual([]);
  });

  it("preserves individual proficiencies when revoking ALL_SAVES", () => {
    const base = savingThrows()
      .withProficiency([Ability.WIS, Ability.CHA])
      .withProficiency(ALL_SAVES);
    const revoked = base.withoutProficiency(ALL_SAVES);

    expect(revoked.allSavesProficient).toBe(false);
    expect(revoked.proficiencies).toEqual([Ability.WIS, Ability.CHA]);
    expect(revoked.proficient(Ability.WIS)).toBe(true);
    expect(revoked.proficient(Ability.DEX)).toBe(false);
  });

  it("returns the same frozen instance when revoking ALL_SAVES while already false", () => {
    const base = savingThrows().withProficiency(Ability.WIS);
    expect(Object.isFrozen(base)).toBe(true);
    expect(base.withoutProficiency(ALL_SAVES)).toBe(base);
  });

  it("returns the same frozen instance when granting ALL_SAVES while already true", () => {
    const all = savingThrows().withProficiency(ALL_SAVES);
    expect(Object.isFrozen(all)).toBe(true);
    expect(all.withProficiency(ALL_SAVES)).toBe(all);
  });

  it("silently deduplicates repeated ALL_SAVES in withProficiency array", () => {
    const all = savingThrows().withProficiency([ALL_SAVES, ALL_SAVES]);
    expect(all.allSavesProficient).toBe(true);
  });

  it("round-trips allSavesProficient cleanly through JSON serialization", () => {
    const original = savingThrows().withProficiency([Ability.CON, ALL_SAVES]);
    const parsed = JSON.parse(JSON.stringify(original)) as SavingThrowsInit;
    expect(new SavingThrows(parsed)).toEqual(original);
  });
});
