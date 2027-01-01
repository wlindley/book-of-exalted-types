import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { Armor, Shield, equipmentProficiencies } from "../equipment/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { Loadout, loadout } from "./index.js";

describe("Loadout", () => {
  it("returns a shared frozen empty instance when called with no arguments", () => {
    const empty = loadout();
    expect(empty).toBeInstanceOf(Loadout);
    expect(empty.armor).toBeUndefined();
    expect(empty.shield).toBeUndefined();
    expect(empty.proficiencies).toBe(equipmentProficiencies());
    expect(empty.armorClassFormulas).toEqual([]);
    expect(empty.armorClassBonuses).toEqual([]);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(Object.isFrozen(empty.armorClassFormulas)).toBe(true);
    expect(Object.isFrozen(empty.armorClassBonuses)).toBe(true);
    expect(loadout()).toBe(empty);
  });

  it("delegates armorClassBreakdown with armor, shield, proficiencies, formulas, and bonuses", () => {
    const gear = loadout()
      .withArmor(Armor.CHAIN_MAIL)
      .withShield(Shield.STANDARD)
      .withProficiencies(equipmentProficiencies().withShieldTraining())
      .withArmorClassFormula({ label: "Mage Armor", base: 13, abilities: [Ability.DEX], requiresUnarmored: true })
      .plusArmorClass(1, "Defense");
    const breakdown = gear.armorClassBreakdown(abilityScores({ [Ability.DEX]: 14 }));
    expect(breakdown.base).toBe(16);
    expect(breakdown.shieldBonus).toBe(2);
    expect(breakdown.flatBonus).toBe(1);
    expect(breakdown.total).toBe(19);
    expect(breakdown.source).toBe("Chain Mail");
  });

  it("delegates speedPenaltyFor to equipped armor", () => {
    const gear = loadout().withArmor(Armor.CHAIN_MAIL);
    expect(gear.speedPenaltyFor(abilityScores({ [Ability.STR]: 12 }))).toBe(10);
  });

  it("returns zero speedPenaltyFor when unarmored", () => {
    expect(loadout().speedPenaltyFor(abilityScores({ [Ability.STR]: 8 }))).toBe(0);
  });

  it("omits zero-value armor class bonuses", () => {
    expect(new Loadout({ armorClassBonuses: [{ value: 0 }] }).armorClassBonuses).toEqual([]);
    expect(
      new Loadout({ armorClassBonuses: [{ value: 0 }, { value: 2, source: "Shield of Faith" }] }).armorClassBonuses,
    ).toEqual([{ value: 2, source: "Shield of Faith" }]);
  });

  it("normalizes negative zero on formula base and maxDexBonus", () => {
    const gear = new Loadout({ armorClassFormulas: [{ base: -0, abilities: [Ability.DEX], maxDexBonus: -0 }] });
    expect(Object.is(gear.armorClassFormulas[0]?.base, 0)).toBe(true);
    expect(Object.is(gear.armorClassFormulas[0]?.maxDexBonus, 0)).toBe(true);
  });

  it("deeply freezes armor class formulas", () => {
    const gear = new Loadout({
      armorClassFormulas: [{ base: 13, abilities: [Ability.DEX], maxDexBonus: 2, allowsShield: false }],
    });
    expect(Object.isFrozen(gear.armorClassFormulas)).toBe(true);
    expect(gear.armorClassFormulas[0]).toBeDefined();
    expect(Object.isFrozen(gear.armorClassFormulas[0])).toBe(true);
    expect(gear.armorClassFormulas[0]?.abilities).toBeDefined();
    expect(Object.isFrozen(gear.armorClassFormulas[0]?.abilities)).toBe(true);
  });

  it("deeply freezes armor class bonuses", () => {
    const gear = new Loadout({ armorClassBonuses: [{ value: 1 }] });
    expect(Object.isFrozen(gear.armorClassBonuses)).toBe(true);
    expect(gear.armorClassBonuses[0]).toBeDefined();
    expect(Object.isFrozen(gear.armorClassBonuses[0])).toBe(true);
  });

  it("serializes enumerable properties via JSON.stringify", () => {
    const gear = loadout()
      .withArmor(Armor.LEATHER)
      .withShield(Shield.STANDARD)
      .withProficiencies(equipmentProficiencies().withShieldTraining())
      .withArmorClassFormula({ label: "Mage Armor", base: 13, abilities: [Ability.DEX] })
      .plusArmorClass(1, "Ring of Protection");
    const json = JSON.parse(JSON.stringify(gear));
    expect(json.armor.id).toBe(Armor.LEATHER.id);
    expect(json.shield.id).toBe(Shield.STANDARD.id);
    expect(json.proficiencies.shields).toBe(true);
    expect(json.armorClassFormulas).toEqual([{ label: "Mage Armor", base: 13, abilities: [Ability.DEX] }]);
    expect(json.armorClassBonuses).toEqual([{ value: 1, source: "Ring of Protection" }]);
  });

  it("rejects negative armor class formula base", () => {
    expect(() => new Loadout({ armorClassFormulas: [{ base: -1, abilities: [] }] })).toThrow(RangeError);
  });

  it("rejects non-integer armor class formula base", () => {
    expect(() => new Loadout({ armorClassFormulas: [{ base: 10.5, abilities: [] }] })).toThrow(RangeError);
  });

  it("rejects negative armor class formula maxDexBonus", () => {
    expect(() => new Loadout({ armorClassFormulas: [{ base: 12, abilities: [Ability.DEX], maxDexBonus: -1 }] })).toThrow(RangeError);
  });

  it("rejects non-integer armor class formula maxDexBonus", () => {
    expect(() => new Loadout({ armorClassFormulas: [{ base: 12, abilities: [Ability.DEX], maxDexBonus: 1.5 }] })).toThrow(RangeError);
  });

  it("rejects non-integer armor class bonus", () => {
    expect(() => new Loadout({ armorClassBonuses: [{ value: 1.5 }] })).toThrow(RangeError);
  });
});
