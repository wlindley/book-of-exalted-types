import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  Armor,
  Shield,
  calculateArmorClass,
  type ArmorClassFormula,
} from "./index.js";

describe("calculateArmorClass formulas and bonuses", () => {
  it("applies an unarmored defense formula when higher than default unarmored AC", () => {
    const barbarian: ArmorClassFormula = {
      label: "Unarmored Defense",
      base: 10,
      abilities: [Ability.DEX, Ability.CON],
      requiresUnarmored: true,
      allowsShield: true,
    };
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 14, [Ability.CON]: 16 }),
      shield: Shield.STANDARD,
      formulas: [barbarian],
    });
    expect(result.base).toBe(15);
    expect(result.shieldBonus).toBe(2);
    expect(result.flatBonus).toBe(0);
    expect(result.total).toBe(17);
    expect(result.source).toBe("Unarmored Defense");
  });

  it("skips a requiresUnarmored formula when wearing armor", () => {
    const mageArmor: ArmorClassFormula = {
      label: "Mage Armor",
      base: 13,
      abilities: [Ability.DEX],
      requiresUnarmored: true,
    };
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 16 }),
      // Leather Armor: base 11 + DEX (+3) = 14
      armor: Armor.LEATHER,
      formulas: [mageArmor],
    });
    expect(result.base).toBe(14);
    expect(result.source).toBe("Leather Armor");
  });

  it("maximizes total AC when a no-shield formula competes with a shield", () => {
    const monk: ArmorClassFormula = {
      label: "Monk Unarmored Defense",
      base: 10,
      abilities: [Ability.DEX, Ability.WIS],
      requiresUnarmored: true,
      allowsShield: false,
    };
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 14, [Ability.WIS]: 12 }),
      shield: Shield.STANDARD,
      formulas: [monk],
    });
    expect(result.base).toBe(12);
    expect(result.shieldBonus).toBe(2);
    expect(result.total).toBe(14);
    expect(result.source).toBe("Unarmored");
  });

  it("picks a no-shield formula when its base AC beats standard AC plus shield", () => {
    const monk: ArmorClassFormula = {
      label: "Monk Unarmored Defense",
      base: 10,
      abilities: [Ability.DEX, Ability.WIS],
      requiresUnarmored: true,
      allowsShield: false,
    };
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 16, [Ability.WIS]: 18 }),
      shield: Shield.STANDARD,
      formulas: [monk],
    });
    expect(result.base).toBe(17);
    expect(result.shieldBonus).toBe(0);
    expect(result.total).toBe(17);
    expect(result.source).toBe("Monk Unarmored Defense");
  });

  it("caps Dexterity modifier using formula maxDexBonus", () => {
    const naturalArmor: ArmorClassFormula = {
      label: "Natural Armor",
      base: 13,
      abilities: [Ability.DEX],
      maxDexBonus: 2,
    };
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 18 }),
      formulas: [naturalArmor],
    });
    expect(result.base).toBe(15);
  });

  it("deduplicates repeated abilities in a formula", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 16 }),
      formulas: [{ label: "Custom", base: 13, abilities: [Ability.DEX, Ability.DEX] }],
    });
    expect(result.base).toBe(16);
  });

  it("defaults unlabeled formula source to Custom Formula", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 14 }),
      formulas: [{ base: 13, abilities: [Ability.DEX] }],
    });
    expect(result.source).toBe("Custom Formula");
  });

  it("accepts a zero formula base", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 10 }),
      formulas: [{ label: "Zero Base", base: 0, abilities: [] }],
    });
    expect(result.base).toBe(10);
  });

  it("sums multiple flat bonuses including negative adjustments", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 12 }),
      // Chain Mail: flat base 16; Standard Shield: +2
      armor: Armor.CHAIN_MAIL,
      shield: Shield.STANDARD,
      bonuses: [
        { value: 1, source: "Defense" },
        { value: 2, source: "Half Cover" },
        { value: -1, source: "Rust" },
      ],
    });
    expect(result.flatBonus).toBe(2);
    expect(result.total).toBe(20);
  });

  it("rejects a negative formula base", () => {
    expect(() =>
      calculateArmorClass({
        abilities: abilityScores(),
        formulas: [{ base: -1, abilities: [] }],
      }),
    ).toThrow(RangeError);
  });

  it("rejects a negative formula maxDexBonus", () => {
    expect(() =>
      calculateArmorClass({
        abilities: abilityScores(),
        formulas: [{ base: 12, abilities: [Ability.DEX], maxDexBonus: -1 }],
      }),
    ).toThrow(RangeError);
  });

  it("rejects a negative formula base even when wearing armor skips a requiresUnarmored formula", () => {
    expect(() =>
      calculateArmorClass({
        abilities: abilityScores(),
        armor: Armor.CHAIN_MAIL,
        formulas: [{ base: -1, abilities: [], requiresUnarmored: true }],
      }),
    ).toThrow(RangeError);
  });

  it("rejects a negative formula maxDexBonus even when wearing armor skips a requiresUnarmored formula", () => {
    expect(() =>
      calculateArmorClass({
        abilities: abilityScores(),
        armor: Armor.CHAIN_MAIL,
        formulas: [{ base: 12, abilities: [Ability.DEX], maxDexBonus: -1, requiresUnarmored: true }],
      }),
    ).toThrow(RangeError);
  });

  it("rejects a non-integer bonus value", () => {
    expect(() =>
      calculateArmorClass({
        abilities: abilityScores(),
        bonuses: [{ value: 1.5, source: "Invalid" }],
      }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when total AC exceeds Number.MAX_SAFE_INTEGER", () => {
    expect(() =>
      calculateArmorClass({
        abilities: abilityScores({ [Ability.DEX]: 10 }),
        bonuses: [{ value: Number.MAX_SAFE_INTEGER }],
      }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when flat bonuses fall below Number.MIN_SAFE_INTEGER", () => {
    expect(() =>
      calculateArmorClass({
        abilities: abilityScores({ [Ability.DEX]: 10 }),
        bonuses: [{ value: Number.MIN_SAFE_INTEGER }, { value: -1 }],
      }),
    ).toThrow(RangeError);
  });
});
