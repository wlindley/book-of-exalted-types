import { describe, expect, it } from "vitest";
import { Ability, PartialAbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver, RolledTargetOutcome, SkippedTargetOutcome } from "../d20-test/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  AbilitySavingThrow,
  SavingThrowProfile,
  SavingThrows,
  savingThrow,
  savingThrows,
  type SavingThrowsInit,
} from "./index.js";

describe("SavingThrows", () => {
  it("returns the same empty frozen instance from savingThrows()", () => {
    const empty = savingThrows();
    expect(empty).toBe(savingThrows());
    expect(Object.isFrozen(empty)).toBe(true);
    expect(empty.proficiencies).toEqual([]);
    expect(empty.proficient(Ability.WIS)).toBe(false);
  });

  it("grants single and batched ability proficiencies in insertion order", () => {
    const saves = savingThrows().withProficiency([Ability.WIS, Ability.CHA]).withProficiency(Ability.STR);
    expect(saves.proficiencies).toEqual([Ability.WIS, Ability.CHA, Ability.STR]);
    expect(saves.proficient(Ability.WIS)).toBe(true);
    expect(saves.proficient(Ability.DEX)).toBe(false);
  });

  it("revokes proficiencies with withoutProficiency", () => {
    const revoked = savingThrows()
      .withProficiency([Ability.STR, Ability.CON, Ability.WIS])
      .withoutProficiency([Ability.STR, Ability.DEX]);
    expect(revoked.proficiencies).toEqual([Ability.CON, Ability.WIS]);
    expect(revoked.proficient(Ability.STR)).toBe(false);
  });

  it("returns the same frozen instance when withProficiency receives an empty array", () => {
    const base = savingThrows().withProficiency(Ability.CON);
    expect(base.withProficiency([])).toBe(base);
  });

  it("returns the same frozen instance when withProficiency makes no change", () => {
    const base = savingThrows().withProficiency(Ability.CON);
    expect(base.withProficiency(Ability.CON)).toBe(base);
  });

  it("returns the same frozen instance when withoutProficiency makes no change", () => {
    const base = savingThrows().withProficiency(Ability.CON);
    expect(base.withoutProficiency(Ability.DEX)).toBe(base);
  });

  it("throws RangeError for duplicate proficiencies in init", () => {
    expect(() => new SavingThrows({ proficiencies: [Ability.STR, Ability.STR] })).toThrow(RangeError);
  });

  it("silently deduplicates repeated proficiencies in withProficiency array", () => {
    const saves = savingThrows().withProficiency([Ability.WIS, Ability.WIS]);
    expect(saves.proficiencies).toEqual([Ability.WIS]);
  });

  it("round-trips cleanly through JSON serialization", () => {
    const original = savingThrows().withProficiency([Ability.CON, Ability.WIS]);
    const parsed = JSON.parse(JSON.stringify(original)) as SavingThrowsInit;
    expect(new SavingThrows(parsed)).toEqual(original);
  });
});

describe("SavingThrowProfile defaults", () => {
  it("defaults omitted subject in SavingThrowProfile constructor", () => {
    const profile = new SavingThrowProfile();
    expect(profile.abilities).toBeUndefined();
    expect(profile.proficiencyBonus.value).toBe(0);
    expect(profile.savingThrows).toBe(savingThrows());
  });
});

describe("AbilitySavingThrow and SavingThrowProfile", () => {
  it("resolves a proficient ability saving throw through D20TestResolver", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.WIS]: 14 }),
      proficiencyBonus: new ProficiencyBonus(3),
      savingThrows: savingThrows().withProficiency(Ability.WIS),
    });
    const test = profile.d20Test(savingThrow(Ability.WIS));
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(test, 15);
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect(outcome.succeeded).toBe(true);
    expect((outcome as RolledTargetOutcome).result.total).toBe(15);
    expect(test.context).toEqual({
      kind: "saving-throw",
      saveKind: "ability",
      ability: Ability.WIS,
      isConcentration: false,
      proficient: true,
    });
    expect(Object.isFrozen(test.context)).toBe(true);
  });

  it("resolves a non-proficient ability saving throw without adding proficiency bonus", async () => {
    const profile = new SavingThrowProfile({
      abilities: abilityScores({ [Ability.DEX]: 16 }),
      proficiencyBonus: new ProficiencyBonus(3),
      savingThrows: savingThrows().withProficiency(Ability.WIS),
    });
    const test = profile.d20Test(savingThrow(Ability.DEX));
    const outcome = await new D20TestResolver(sequenceRng([11])).resolveAgainst(test, 15);
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledTargetOutcome).result.total).toBe(14);
    expect(outcome.succeeded).toBe(false);
    expect(test.context.proficient).toBe(false);
  });

  it("auto-fails without rolling when subject omits abilities", async () => {
    const test = new SavingThrowProfile({}).d20Test(savingThrow(Ability.DEX));
    const outcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(test, 5);
    expect(outcome).toBeInstanceOf(SkippedTargetOutcome);
    expect(outcome.succeeded).toBe(false);
    expect(test.modifiers).toEqual([]);
    expect((outcome as SkippedTargetOutcome).forced).toEqual({ succeeded: false, source: "No dexterity score" });
  });

  it("auto-fails missing abilities and rolls present abilities on PartialAbilityScores", async () => {
    const sword = new SavingThrowProfile({ abilities: new PartialAbilityScores({ [Ability.WIS]: 14 }) });
    const strOutcome = await new D20TestResolver(sequenceRng([])).resolveAgainst(sword.d20Test(savingThrow(Ability.STR)), 10);
    const wisOutcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(sword.d20Test(savingThrow(Ability.WIS)), 12);
    expect(strOutcome.rolled).toBe(false);
    expect(strOutcome.succeeded).toBe(false);
    expect(wisOutcome.rolled).toBe(true);
    expect(wisOutcome.succeeded).toBe(true);
  });

  it("serializes AbilitySavingThrow cleanly to JSON", () => {
    const prompt = savingThrow(Ability.CON);
    expect(prompt).toBeInstanceOf(AbilitySavingThrow);
    expect(JSON.parse(JSON.stringify(prompt))).toEqual({ kind: "ability", ability: "constitution" });
  });
});
