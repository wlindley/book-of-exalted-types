import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { abilityScores } from "../testing/ability-check.js";
import { ALL_ARMOR_CATEGORIES, Armor, ArmorCategory } from "./index.js";

describe("Armor", () => {
  it("exposes all three SRD armor categories", () => {
    expect(ALL_ARMOR_CATEGORIES).toEqual([
      ArmorCategory.LIGHT,
      ArmorCategory.MEDIUM,
      ArmorCategory.HEAVY,
    ]);
  });

  it("freezes ALL_ARMOR_CATEGORIES", () => {
    expect(Object.isFrozen(ALL_ARMOR_CATEGORIES)).toBe(true);
  });

  it("normalizes id and defaults baseId to normalized id", () => {
    const armor = new Armor({
      id: "  Mithral  Shirt ",
      name: "Mithral Shirt",
      category: ArmorCategory.MEDIUM,
      baseAc: 13,
      weightLb: 10,
      costCp: 50000,
    });
    expect(armor.id).toBe("mithral shirt");
    expect(armor.baseId).toBe("mithral shirt");
  });

  it("stores armor properties on constructed instances", () => {
    const armor = new Armor({
      id: "mithral-shirt",
      name: "Mithral Shirt",
      category: ArmorCategory.MEDIUM,
      baseAc: 13,
      weightLb: 10,
      costCp: 50000,
    });
    expect(armor.name).toBe("Mithral Shirt");
    expect(armor.category).toBe(ArmorCategory.MEDIUM);
    expect(armor.baseAc).toBe(13);
    expect(armor.stealthDisadvantage).toBe(false);
    expect(armor.weightLb).toBe(10);
    expect(armor.costCp).toBe(50000);
  });

  it("freezes constructed Armor instances", () => {
    const armor = new Armor({
      id: "custom-leather",
      name: "Custom Leather",
      category: ArmorCategory.LIGHT,
      baseAc: 11,
      weightLb: 10,
    });
    expect(Object.isFrozen(armor)).toBe(true);
  });

  it("defaults medium armor maxDexBonus to 2", () => {
    const armor = new Armor({
      id: "custom-medium",
      name: "Custom Medium",
      category: ArmorCategory.MEDIUM,
      baseAc: 13,
      weightLb: 20,
    });
    expect(armor.maxDexBonus).toBe(2);
  });

  it("normalizes an explicit baseId separately from id", () => {
    const armor = new Armor({
      id: "chain-mail-plus-1",
      baseId: "  Chain-Mail ",
      name: "+1 Chain Mail",
      category: ArmorCategory.HEAVY,
      baseAc: 17,
      strengthRequirement: 13,
      stealthDisadvantage: true,
      weightLb: 55,
    });
    expect(armor.id).toBe("chain-mail-plus-1");
    expect(armor.baseId).toBe("chain-mail");
  });

  it("leaves maxDexBonus and costCp undefined when omitted on heavy armor", () => {
    const armor = new Armor({
      id: "chain-mail-plus-1",
      name: "+1 Chain Mail",
      category: ArmorCategory.HEAVY,
      baseAc: 17,
      weightLb: 55,
    });
    expect(armor.maxDexBonus).toBeUndefined();
    expect(armor.costCp).toBeUndefined();
  });

  it("rejects maxDexBonus on non-medium armor", () => {
    expect(
      () =>
        new Armor({
          id: "bad-heavy",
          name: "Bad Heavy",
          category: ArmorCategory.HEAVY,
          baseAc: 16,
          maxDexBonus: 1,
          weightLb: 50,
        }),
    ).toThrow(RangeError);
  });

  it("respects an explicit maxDexBonus override on medium armor", () => {
    const armor = new Armor({
      id: "fitted-breastplate",
      name: "Fitted Breastplate",
      category: ArmorCategory.MEDIUM,
      baseAc: 14,
      maxDexBonus: 3,
      weightLb: 20,
    });
    expect(armor.maxDexBonus).toBe(3);
  });

  it("normalizes negative zero weightLb to positive zero", () => {
    const armor = new Armor({
      id: "gossamer-robe",
      name: "Gossamer Robe",
      category: ArmorCategory.LIGHT,
      baseAc: 11,
      weightLb: -0,
    });
    expect(Object.is(armor.weightLb, 0)).toBe(true);
  });

  it("normalizes negative zero costCp to positive zero", () => {
    const armor = new Armor({
      id: "free-robe",
      name: "Free Robe",
      category: ArmorCategory.LIGHT,
      baseAc: 11,
      weightLb: 1,
      costCp: -0,
    });
    expect(Object.is(armor.costCp, 0)).toBe(true);
  });

  it("returns 10 ft speed penalty when Strength is below requirement", () => {
    expect(Armor.CHAIN_MAIL.speedPenaltyFor(abilityScores({ [Ability.STR]: 12 }))).toBe(10);
  });

  it("returns 0 speed penalty when Strength meets requirement", () => {
    expect(Armor.CHAIN_MAIL.speedPenaltyFor(abilityScores({ [Ability.STR]: 13 }))).toBe(0);
  });

  it("returns 0 speed penalty when armor has no Strength requirement", () => {
    expect(Armor.RING_MAIL.speedPenaltyFor(abilityScores({ [Ability.STR]: 8 }))).toBe(0);
  });

  it("provides all 12 SRD 5.2.1 armor presets", () => {
    expect(Armor.PADDED.stealthDisadvantage).toBe(true);
    expect(Armor.LEATHER.baseAc).toBe(11);
    expect(Armor.STUDDED_LEATHER.baseAc).toBe(12);
    expect(Armor.HIDE.maxDexBonus).toBe(2);
    expect(Armor.CHAIN_SHIRT.baseAc).toBe(13);
    expect(Armor.SCALE_MAIL.stealthDisadvantage).toBe(true);
    expect(Armor.BREASTPLATE.stealthDisadvantage).toBe(false);
    expect(Armor.HALF_PLATE.baseAc).toBe(15);
    expect(Armor.RING_MAIL.strengthRequirement).toBeUndefined();
    expect(Armor.CHAIN_MAIL.strengthRequirement).toBe(13);
    expect(Armor.SPLINT.baseAc).toBe(17);
    expect(Armor.PLATE.baseAc).toBe(18);
    expect(Armor.PLATE.costCp).toBe(150000);
  });

  it("round-trips through JSON serialization", () => {
    const json = JSON.parse(JSON.stringify(Armor.PLATE));
    expect(new Armor(json)).toEqual(Armor.PLATE);
  });

  it("rejects an empty id", () => {
    expect(
      () => new Armor({ id: "   ", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5 }),
    ).toThrow(RangeError);
  });

  it("rejects an empty name", () => {
    expect(
      () => new Armor({ id: "test", name: "  ", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5 }),
    ).toThrow(RangeError);
  });

  it("rejects a non-positive baseAc", () => {
    expect(
      () => new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: 0, weightLb: 5 }),
    ).toThrow(RangeError);
  });

  it("rejects a negative maxDexBonus", () => {
    expect(
      () =>
        new Armor({
          id: "test",
          name: "Test",
          category: ArmorCategory.MEDIUM,
          baseAc: 12,
          maxDexBonus: -1,
          weightLb: 10,
        }),
    ).toThrow(RangeError);
  });

  it("rejects a non-positive strengthRequirement", () => {
    expect(
      () =>
        new Armor({
          id: "test",
          name: "Test",
          category: ArmorCategory.HEAVY,
          baseAc: 16,
          strengthRequirement: 0,
          weightLb: 50,
        }),
    ).toThrow(RangeError);
  });

  it("rejects a negative weightLb", () => {
    expect(
      () => new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: -1 }),
    ).toThrow(RangeError);
  });

  it("rejects a non-finite weightLb", () => {
    expect(
      () => new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: Infinity }),
    ).toThrow(RangeError);
  });

  it("rejects a negative costCp", () => {
    expect(
      () =>
        new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5, costCp: -1 }),
    ).toThrow(RangeError);
  });
});
