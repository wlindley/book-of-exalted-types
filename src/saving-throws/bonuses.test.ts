import { describe, expect, it } from "vitest";
import { Ability, PartialAbilityScores } from "../abilities/index.js";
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

describe("SavingThrows ability and flat bonuses", () => {
  it("clamps an ALL_SAVES ability bonus up to min when the ability modifier is lower", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.DEX]: 10, [Ability.CHA]: 8 }),
      savingThrows: savingThrows().withAbilityBonus(ALL_SAVES, Ability.CHA, {
        min: 1,
        source: "Aura of Protection",
      }),
    });

    const test = profile.d20Test(savingThrow(Ability.DEX));
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(test, 11);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.total).toBe(11);
    expect(test.modifiers).toEqual([{ kind: "flat", value: 1, source: "Aura of Protection" }]);
  });

  it("uses the raw ability modifier when it exceeds min", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.DEX]: 10, [Ability.CHA]: 18 }),
      savingThrows: savingThrows().withAbilityBonus(ALL_SAVES, Ability.CHA, {
        min: 1,
        source: "Aura of Protection",
      }),
    });

    const test = profile.d20Test(savingThrow(Ability.DEX));
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(test, 14);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.total).toBe(14);
  });

  it("applies per-ability ability bonus using ability name as default source and omits non-matching saves", () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.WIS]: 10, [Ability.DEX]: 10, [Ability.INT]: 16 }),
      savingThrows: savingThrows().withAbilityBonus(Ability.WIS, Ability.INT),
    });

    expect(profile.d20Test(savingThrow(Ability.WIS)).modifiers).toEqual([
      { kind: "flat", value: 3, source: Ability.INT },
    ]);
    expect(profile.d20Test(savingThrow(Ability.DEX)).modifiers).toEqual([]);
  });

  it("skips ability bonuses whose referenced ability score is absent on PartialAbilityScores", async () => {
    const profile = new SavingThrowProfile({
      abilities: new PartialAbilityScores({ [Ability.WIS]: 14 }),
      savingThrows: savingThrows().withAbilityBonus(ALL_SAVES, Ability.CHA, {
        min: 1,
        source: "Aura",
      }),
    });

    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(
      profile.d20Test(savingThrow(Ability.WIS)),
      12,
    );
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.total).toBe(12);
  });

  it("applies ALL_SAVES and per-ability flat bonuses via plus and minus with source provenance", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.DEX]: 12, [Ability.WIS]: 10 }),
      savingThrows: savingThrows()
        .plus(ALL_SAVES, 1, "Cloak of Protection")
        .plus(Ability.DEX, 2, "Half Cover")
        .minus(Ability.DEX, 1, "Curse"),
    });

    const dexTest = profile.d20Test(savingThrow(Ability.DEX));
    const dexOutcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(dexTest, 13);
    expect(dexOutcome).toBeInstanceOf(RolledTargetOutcome);
    expect((dexOutcome as RolledTargetOutcome).result.total).toBe(13);
    expect(dexTest.modifiers).toEqual([
      { kind: "flat", value: 1, source: Ability.DEX },
      { kind: "flat", value: 1, source: "Cloak of Protection" },
      { kind: "flat", value: 2, source: "Half Cover" },
      { kind: "flat", value: -1, source: "Curse" },
    ]);

    const wisOutcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(
      profile.d20Test(savingThrow(Ability.WIS)),
      11,
    );
    expect(wisOutcome).toBeInstanceOf(RolledTargetOutcome);
    expect((wisOutcome as RolledTargetOutcome).result.total).toBe(11);
  });

  it("returns the same frozen instance for zero flat bonus in plus", () => {
    const base = savingThrows().withProficiency(Ability.CON);
    expect(Object.isFrozen(base)).toBe(true);
    expect(base.plus(ALL_SAVES, 0, "None")).toBe(base);
  });

  it("returns the same frozen instance for zero flat bonus in minus", () => {
    const base = savingThrows().withProficiency(Ability.CON);
    expect(Object.isFrozen(base)).toBe(true);
    expect(base.minus(Ability.CON, 0, "None")).toBe(base);
  });

  it("strips zero-value flat bonuses and normalizes -0 min in constructor", () => {
    const saves = new SavingThrows({
      abilityBonuses: [{ scope: ALL_SAVES, ability: Ability.CHA, min: -0 }],
      flatBonuses: [
        { scope: ALL_SAVES, value: 0, source: "Zero" },
        { scope: Ability.DEX, value: 2, source: "Cover" },
      ],
    });

    expect(Object.is(saves.abilityBonuses[0]?.min, 0)).toBe(true);
    expect(saves.flatBonuses).toEqual([{ scope: Ability.DEX, value: 2, source: "Cover" }]);
  });

  it("preserves all fields across withAbilityBonus, plus, minus, and withProficiency updates", () => {
    const populated = savingThrows()
      .withProficiency([Ability.WIS, ALL_SAVES])
      .withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1 })
      .plus(ALL_SAVES, 1, "Ring");

    const afterAbility = populated.withAbilityBonus(Ability.CON, Ability.INT);
    expect(afterAbility.proficiencies).toEqual([Ability.WIS]);
    expect(afterAbility.allSavesProficient).toBe(true);
    expect(afterAbility.flatBonuses).toHaveLength(1);

    const afterPlus = populated.plus(Ability.DEX, 2, "Cover");
    expect(afterPlus.proficiencies).toEqual([Ability.WIS]);
    expect(afterPlus.allSavesProficient).toBe(true);
    expect(afterPlus.abilityBonuses).toHaveLength(1);

    const afterMinus = populated.minus(Ability.STR, 2, "Penalty");
    expect(afterMinus.proficiencies).toEqual([Ability.WIS]);
    expect(afterMinus.allSavesProficient).toBe(true);
    expect(afterMinus.abilityBonuses).toHaveLength(1);
    expect(afterMinus.flatBonuses).toHaveLength(2);

    const afterProf = populated.withProficiency(Ability.CON);
    expect(afterProf.abilityBonuses).toHaveLength(1);
    expect(afterProf.flatBonuses).toHaveLength(1);
  });

  it.each([
    ["non-integer min", () => savingThrows().withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1.5 })],
    ["unsafe integer min", () => savingThrows().withAbilityBonus(ALL_SAVES, Ability.CHA, { min: Number.MAX_SAFE_INTEGER + 1 })],
    ["non-integer plus", () => savingThrows().plus(ALL_SAVES, 1.5)],
    ["non-integer minus", () => savingThrows().minus(Ability.DEX, Number.NaN)],
  ])("throws RangeError for %s", (_label, fn) => {
    expect(fn).toThrow(RangeError);
  });

  it("round-trips ability and flat bonuses cleanly through JSON serialization", () => {
    const original = savingThrows()
      .withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1, source: "Aura of Protection" })
      .plus(ALL_SAVES, 1, "Cloak of Protection")
      .minus(Ability.CON, 2);
    const parsed = JSON.parse(JSON.stringify(original)) as SavingThrowsInit;
    expect(new SavingThrows(parsed)).toEqual(original);
  });
});
