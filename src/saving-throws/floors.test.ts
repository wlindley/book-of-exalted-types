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

describe("SavingThrows floors", () => {
  it("applies matching ALL_SAVES and per-ability floors using the highest minValue", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores(),
      savingThrows: savingThrows()
        .withFloor(ALL_SAVES, 8, "Baseline")
        .withFloor(Ability.CON, 10, "Stalwart")
        .withFloor(Ability.WIS, 12, "Mind Shield"),
    });

    const conTest = profile.d20Test(savingThrow(Ability.CON));
    const conOutcome = await new D20TestResolver(sequenceRng([3])).resolveAgainst(conTest, 10);
    expect(conOutcome).toBeInstanceOf(RolledTargetOutcome);
    expect(conTest.floor).toEqual({ minValue: 10, source: "Stalwart" });
    expect((conOutcome as RolledTargetOutcome).result.effectiveD20).toBe(10);
    expect(conOutcome.succeeded).toBe(true);
  });

  it.each([
    ["below 1", 0],
    ["above 20", 21],
    ["non-integer", 10.5],
  ])("throws RangeError when withFloor receives %s minValue", (_label, minValue) => {
    expect(() => savingThrows().withFloor(Ability.CON, minValue)).toThrow(RangeError);
  });

  it("preserves all other fields across withFloor", () => {
    const updated = savingThrows()
      .withProficiency([Ability.WIS, ALL_SAVES])
      .withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1 })
      .plus(ALL_SAVES, 1, "Cloak")
      .withAdvantage(Ability.WIS, "Adv")
      .withDisadvantage(Ability.DEX, "Disadv")
      .withFloor(ALL_SAVES, 10, "Floor")
      .withFloor(Ability.CON, 12, "Floor2");

    expect(updated.proficiencies).toEqual([Ability.WIS]);
    expect(updated.allSavesProficient).toBe(true);
    expect(updated.abilityBonuses).toHaveLength(1);
    expect(updated.flatBonuses).toHaveLength(1);
    expect(updated.advantageSources).toHaveLength(1);
    expect(updated.disadvantageSources).toHaveLength(1);
    expect(updated.floors).toHaveLength(2);
  });

  it("round-trips floors cleanly through JSON serialization", () => {
    const original = savingThrows()
      .withFloor(ALL_SAVES, 10, "Floor")
      .withFloor(Ability.STR, 8);
    const parsed = JSON.parse(JSON.stringify(original)) as SavingThrowsInit;
    expect(new SavingThrows(parsed)).toEqual(original);
  });
});
