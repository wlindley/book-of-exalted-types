import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { abilityScores } from "../testing/ability-scores.js";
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

  it("leaves maxDexBonus undefined on light armor", () => {
    const armor = new Armor({ id: "l", name: "L", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5 });
    expect(armor.maxDexBonus).toBeUndefined();
  });

  it("leaves maxDexBonus undefined on heavy armor", () => {
    const armor = new Armor({ id: "h", name: "H", category: ArmorCategory.HEAVY, baseAc: 16, weightLb: 50 });
    expect(armor.maxDexBonus).toBeUndefined();
  });

  it("leaves costCp undefined when omitted on light armor", () => {
    const armor = new Armor({ id: "l", name: "L", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5 });
    expect(armor.costCp).toBeUndefined();
  });

  it("leaves costCp undefined when omitted on medium armor", () => {
    const armor = new Armor({ id: "m", name: "M", category: ArmorCategory.MEDIUM, baseAc: 13, weightLb: 20 });
    expect(armor.costCp).toBeUndefined();
  });

  it("leaves costCp undefined when omitted on heavy armor", () => {
    const armor = new Armor({ id: "h", name: "H", category: ArmorCategory.HEAVY, baseAc: 16, weightLb: 50 });
    expect(armor.costCp).toBeUndefined();
  });

  it("rejects maxDexBonus on light armor", () => {
    expect(
      () =>
        new Armor({
          id: "bad-light",
          name: "Bad Light",
          category: ArmorCategory.LIGHT,
          baseAc: 11,
          maxDexBonus: 2,
          weightLb: 8,
        }),
    ).toThrow(RangeError);
  });

  it("rejects maxDexBonus on heavy armor", () => {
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

  it("accepts zero baseAc and strengthRequirement", () => {
    const armor = new Armor({
      id: "cursed-plate",
      name: "Cursed Plate",
      category: ArmorCategory.HEAVY,
      baseAc: 0,
      strengthRequirement: 0,
      weightLb: 50,
    });
    expect(armor.baseAc).toBe(0);
    expect(armor.strengthRequirement).toBe(0);
  });

  it("normalizes negative zero weightLb to positive zero", () => {
    const armor = new Armor({ id: "robe", name: "Robe", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: -0 });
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

  it.each([
    [Armor.PADDED, ArmorCategory.LIGHT, 11, undefined, undefined, true, 8, 500],
    [Armor.LEATHER, ArmorCategory.LIGHT, 11, undefined, undefined, false, 10, 1000],
    [Armor.STUDDED_LEATHER, ArmorCategory.LIGHT, 12, undefined, undefined, false, 13, 4500],
    [Armor.HIDE, ArmorCategory.MEDIUM, 12, 2, undefined, false, 12, 1000],
    [Armor.CHAIN_SHIRT, ArmorCategory.MEDIUM, 13, 2, undefined, false, 20, 5000],
    [Armor.SCALE_MAIL, ArmorCategory.MEDIUM, 14, 2, undefined, true, 45, 5000],
    [Armor.BREASTPLATE, ArmorCategory.MEDIUM, 14, 2, undefined, false, 20, 40000],
    [Armor.HALF_PLATE, ArmorCategory.MEDIUM, 15, 2, undefined, true, 40, 75000],
    [Armor.RING_MAIL, ArmorCategory.HEAVY, 14, undefined, undefined, true, 40, 3000],
    [Armor.CHAIN_MAIL, ArmorCategory.HEAVY, 16, undefined, 13, true, 55, 7500],
    [Armor.SPLINT, ArmorCategory.HEAVY, 17, undefined, 15, true, 60, 20000],
    [Armor.PLATE, ArmorCategory.HEAVY, 18, undefined, 15, true, 65, 150000],
  ] as const)(
    "defines SRD 5.2.1 preset %s with all properties",
    (preset, category, baseAc, maxDexBonus, strengthRequirement, stealthDisadvantage, weightLb, costCp) => {
      expect(preset.category).toBe(category);
      expect(preset.baseAc).toBe(baseAc);
      expect(preset.maxDexBonus).toBe(maxDexBonus);
      expect(preset.strengthRequirement).toBe(strengthRequirement);
      expect(preset.stealthDisadvantage).toBe(stealthDisadvantage);
      expect(preset.weightLb).toBe(weightLb);
      expect(preset.costCp).toBe(costCp);
    },
  );

  it("round-trips through JSON serialization", () => {
    const json = JSON.parse(JSON.stringify(Armor.PLATE));
    expect(new Armor(json)).toEqual(Armor.PLATE);
  });

  it("rejects an empty id", () => {
    expect(() => new Armor({ id: "   ", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5 })).toThrow(
      RangeError,
    );
  });

  it("rejects an empty name", () => {
    expect(() => new Armor({ id: "test", name: "  ", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5 })).toThrow(
      RangeError,
    );
  });

  it("rejects a negative baseAc", () => {
    expect(() => new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: -1, weightLb: 5 })).toThrow(
      RangeError,
    );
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

  it("rejects a negative strengthRequirement", () => {
    expect(
      () =>
        new Armor({
          id: "test",
          name: "Test",
          category: ArmorCategory.HEAVY,
          baseAc: 16,
          strengthRequirement: -1,
          weightLb: 50,
        }),
    ).toThrow(RangeError);
  });

  it("rejects a negative weightLb", () => {
    expect(() => new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: -1 })).toThrow(
      RangeError,
    );
  });

  it("rejects a non-finite weightLb", () => {
    expect(
      () => new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: Infinity }),
    ).toThrow(RangeError);
  });

  it("rejects a negative costCp", () => {
    expect(
      () => new Armor({ id: "test", name: "Test", category: ArmorCategory.LIGHT, baseAc: 11, weightLb: 5, costCp: -1 }),
    ).toThrow(RangeError);
  });

  it("exposes all 12 SRD armor presets in frozen Armor.SRD_ALL", () => {
    expect(Object.isFrozen(Armor.SRD_ALL)).toBe(true);
    expect(Armor.SRD_ALL).toHaveLength(12);
    expect(new Set(Armor.SRD_ALL.map((preset) => preset.id)).size).toBe(12);
  });
});
