import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  Armor,
  ArmorCategory,
  ArmorClassResult,
  Shield,
  calculateArmorClass,
  equipmentProficiencies,
} from "./index.js";

describe("calculateArmorClass", () => {
  it("computes unarmored base AC as 10 plus Dexterity modifier", () => {
    const result = calculateArmorClass({ abilities: abilityScores({ [Ability.DEX]: 16 }) });
    expect(result.base).toBe(13);
    expect(result.shieldBonus).toBe(0);
    expect(result.total).toBe(13);
    expect(result.source).toBe("Unarmored");
  });

  it("returns an ArmorClassResult instance", () => {
    const result = calculateArmorClass({ abilities: abilityScores({ [Ability.DEX]: 10 }) });
    expect(result).toBeInstanceOf(ArmorClassResult);
  });

  it("returns a frozen ArmorClassResult", () => {
    const result = calculateArmorClass({ abilities: abilityScores({ [Ability.DEX]: 10 }) });
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("applies negative Dexterity modifier to unarmored AC", () => {
    const result = calculateArmorClass({ abilities: abilityScores({ [Ability.DEX]: 6 }) });
    expect(result.total).toBe(8);
  });

  it("computes light armor AC with full Dexterity modifier", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 18 }),
      // Studded Leather: base 12 + DEX (+4) = 16
      armor: Armor.STUDDED_LEATHER,
    });
    expect(result.base).toBe(16);
    expect(result.total).toBe(16);
    expect(result.source).toBe("Studded Leather Armor");
  });

  it("caps positive Dexterity modifier on medium armor", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 18 }),
      // Breastplate: base 14 + DEX (max +2) = 16
      armor: Armor.BREASTPLATE,
    });
    expect(result.base).toBe(16);
    expect(result.total).toBe(16);
  });

  it("applies negative Dexterity modifier to medium armor", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 8 }),
      // Breastplate: base 14 + DEX (-1, max +2) = 13
      armor: Armor.BREASTPLATE,
    });
    expect(result.base).toBe(13);
  });

  it("ignores negative Dexterity modifier on heavy armor", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 6 }),
      // Chain Mail: flat base 16 (no DEX)
      armor: Armor.CHAIN_MAIL,
    });
    expect(result.base).toBe(16);
    expect(result.total).toBe(16);
    expect(result.source).toBe("Chain Mail");
  });

  it("adds shield AC bonus when trained with shields", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 12 }),
      // Chain Mail: flat base 16; Standard Shield: +2
      armor: Armor.CHAIN_MAIL,
      shield: Shield.STANDARD,
    });
    expect(result.base).toBe(16);
    expect(result.shieldBonus).toBe(2);
    expect(result.total).toBe(18);
  });

  it("zeroes shield AC bonus when lacking shield training", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 12 }),
      // Chain Mail: flat base 16; Standard Shield: +2 ignored without training
      armor: Armor.CHAIN_MAIL,
      shield: Shield.STANDARD,
      hasShieldTraining: false,
    });
    expect(result.shieldBonus).toBe(0);
    expect(result.total).toBe(16);
  });

  it("serializes result source fields to plain JSON", () => {
    const result = calculateArmorClass({
      abilities: abilityScores({ [Ability.DEX]: 14 }),
      // Leather Armor: base 11 + DEX (+2) = 13; Standard Shield: +2
      armor: Armor.LEATHER,
      shield: Shield.STANDARD,
    });
    expect(JSON.parse(JSON.stringify(result))).toEqual({
      base: 13,
      shieldBonus: 2,
      flatBonus: 0,
      source: "Leather Armor",
    });
  });

  it("zeroes shield AC bonus when proficiencies lack shield training", () => {
    const result = calculateArmorClass({
      abilities: abilityScores(),
      // Chain Mail: flat base 16; Standard Shield: +2 ignored without training
      armor: Armor.CHAIN_MAIL,
      shield: Shield.STANDARD,
      proficiencies: equipmentProficiencies().withArmorTraining(ArmorCategory.HEAVY),
    });
    expect(result.shieldBonus).toBe(0);
    expect(result.total).toBe(16);
  });

  it("adds shield AC bonus when proficiencies include shield training", () => {
    const result = calculateArmorClass({
      abilities: abilityScores(),
      // Chain Mail: flat base 16; Standard Shield: +2
      armor: Armor.CHAIN_MAIL,
      shield: Shield.STANDARD,
      proficiencies: equipmentProficiencies().withArmorTraining(ArmorCategory.HEAVY).withShieldTraining(),
    });
    expect(result.shieldBonus).toBe(2);
    expect(result.total).toBe(18);
  });

  it("lets explicit hasShieldTraining override proficiencies.shields", () => {
    const result = calculateArmorClass({
      abilities: abilityScores(),
      // Chain Mail: flat base 16; Standard Shield: +2 forced by explicit override
      armor: Armor.CHAIN_MAIL,
      shield: Shield.STANDARD,
      proficiencies: equipmentProficiencies(),
      hasShieldTraining: true,
    });
    expect(result.shieldBonus).toBe(2);
    expect(result.total).toBe(18);
  });
});
