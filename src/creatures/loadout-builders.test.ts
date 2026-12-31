import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { Armor, Shield, Tool, Weapon, equipmentProficiencies, tool } from "../equipment/index.js";
import { loadout } from "./index.js";

describe("Loadout builders", () => {
  it("defaults weapons to an empty frozen array", () => {
    expect(loadout().weapons).toEqual([]);
    expect(Object.isFrozen(loadout().weapons)).toBe(true);
  });

  it("defaults tools to an empty frozen array", () => {
    expect(loadout().tools).toEqual([]);
    expect(Object.isFrozen(loadout().tools)).toBe(true);
  });

  it("equips armor while preserving other fields", () => {
    const base = loadout({ shield: Shield.STANDARD, weapons: [Weapon.LONGSWORD] });
    const armored = base.withArmor(Armor.PLATE);
    expect(armored.armor).toBe(Armor.PLATE);
    expect(armored.shield).toBe(Shield.STANDARD);
    expect(armored.weapons).toEqual([Weapon.LONGSWORD]);
    expect(armored.withArmor(Armor.PLATE)).toBe(armored);
  });

  it("removes equipped armor as a no-op when unarmored", () => {
    const base = loadout();
    expect(base.withoutArmor()).toBe(base);
    expect(base.withArmor(Armor.PLATE).withoutArmor().armor).toBeUndefined();
  });

  it("equips a shield while preserving other fields", () => {
    const base = loadout({ armor: Armor.LEATHER });
    const shielded = base.withShield(Shield.STANDARD);
    expect(shielded.shield).toBe(Shield.STANDARD);
    expect(shielded.armor).toBe(Armor.LEATHER);
    expect(shielded.withShield(Shield.STANDARD)).toBe(shielded);
  });

  it("removes an equipped shield as a no-op when absent", () => {
    const base = loadout();
    expect(base.withoutShield()).toBe(base);
    expect(base.withShield(Shield.STANDARD).withoutShield().shield).toBeUndefined();
  });

  it("adds weapons deduplicating repeated ids while preserving other fields", () => {
    const base = loadout({ armor: Armor.LEATHER });
    const armed = base.withWeapon(Weapon.LONGSWORD).withWeapon([Weapon.LONGSWORD, Weapon.DAGGER, Weapon.DAGGER]);
    expect(armed.weapons).toEqual([Weapon.LONGSWORD, Weapon.DAGGER]);
    expect(armed.armor).toBe(Armor.LEATHER);
    expect(armed.withWeapon(Weapon.DAGGER)).toBe(armed);
    expect(armed.withWeapon([])).toBe(armed);
  });

  it("replaces an existing weapon in place when sharing the same id", () => {
    const upgraded = new Weapon({
      id: Weapon.DAGGER.id, baseId: Weapon.DAGGER.baseId, name: "Dagger +1",
      category: Weapon.DAGGER.category, rangeKind: Weapon.DAGGER.rangeKind,
      damage: Weapon.DAGGER.damage, weightLb: Weapon.DAGGER.weightLb,
    });
    const armed = loadout({ weapons: [Weapon.LONGSWORD, Weapon.DAGGER] });
    expect(armed.withWeapon(upgraded).weapons).toEqual([Weapon.LONGSWORD, upgraded]);
  });

  it("removes one or more weapons by instance or normalized id", () => {
    const armed = loadout({ weapons: [Weapon.LONGSWORD, Weapon.DAGGER], armor: Armor.LEATHER });
    expect(armed.withoutWeapon(Weapon.LONGSWORD).weapons).toEqual([Weapon.DAGGER]);
    expect(armed.withoutWeapon("  DAGGER ").armor).toBe(Armor.LEATHER);
    expect(armed.withoutWeapon([Weapon.LONGSWORD, "dagger"]).weapons).toEqual([]);
    expect(armed.withoutWeapon(Weapon.CLUB)).toBe(armed);
  });

  it("adds normalized tools deduplicating in order while preserving other fields", () => {
    const kit = loadout({ tools: [Tool.THIEVES_TOOLS], armor: Armor.LEATHER }).withTool([
      Tool.THIEVES_TOOLS, tool("  Herbalism   Kit "),
    ]);
    expect(kit.tools).toEqual([Tool.THIEVES_TOOLS, Tool.HERBALISM_KIT]);
    expect(kit.armor).toBe(Armor.LEATHER);
    expect(kit.withTool(Tool.THIEVES_TOOLS)).toBe(kit);
    expect(kit.withTool([])).toBe(kit);
  });

  it("removes one or more matching tools", () => {
    const kit = loadout({ tools: [Tool.THIEVES_TOOLS, Tool.HERBALISM_KIT] });
    expect(kit.withoutTool(Tool.THIEVES_TOOLS).tools).toEqual([Tool.HERBALISM_KIT]);
    expect(kit.withoutTool([Tool.THIEVES_TOOLS, Tool.HERBALISM_KIT]).tools).toEqual([]);
    expect(kit.withoutTool(Tool.SMITHS_TOOLS)).toBe(kit);
  });

  it("updates proficiencies while preserving other fields", () => {
    const profs = equipmentProficiencies().withShieldTraining();
    const updated = loadout({ weapons: [Weapon.DAGGER] }).withProficiencies(profs);
    expect(updated.proficiencies).toBe(profs);
    expect(updated.weapons).toEqual([Weapon.DAGGER]);
    expect(updated.withProficiencies(profs)).toBe(updated);
  });

  it("appends deeply frozen armor class formulas while preserving other fields", () => {
    const formula = { label: "Mage Armor", base: 13, abilities: [Ability.DEX], requiresUnarmored: true };
    const updated = loadout({ weapons: [Weapon.DAGGER] }).withArmorClassFormula(formula);
    expect(updated.armorClassFormulas).toEqual([formula]);
    expect(Object.isFrozen(updated.armorClassFormulas[0])).toBe(true);
    expect(updated.weapons).toEqual([Weapon.DAGGER]);
  });

  it("appends positive armor class bonuses via plusArmorClass", () => {
    const base = loadout({ weapons: [Weapon.DAGGER] });
    expect(base.plusArmorClass(0)).toBe(base);
    const buffed = base.plusArmorClass(2, "Shield of Faith");
    expect(buffed.armorClassBonuses).toEqual([{ value: 2, source: "Shield of Faith" }]);
    expect(buffed.weapons).toEqual([Weapon.DAGGER]);
    expect(base.plusArmorClass(1).armorClassBonuses).toEqual([{ value: 1 }]);
  });

  it("appends negative armor class penalties via minusArmorClass", () => {
    const base = loadout({ weapons: [Weapon.DAGGER] });
    expect(base.minusArmorClass(0)).toBe(base);
    expect(base.minusArmorClass(1, "Rust").armorClassBonuses).toEqual([{ value: -1, source: "Rust" }]);
  });

  it("serializes weapons and tools via JSON.stringify", () => {
    const json = JSON.parse(JSON.stringify(loadout({ weapons: [Weapon.DAGGER], tools: [Tool.THIEVES_TOOLS] })));
    expect(json.weapons[0].id).toBe(Weapon.DAGGER.id);
    expect(json.tools).toEqual([Tool.THIEVES_TOOLS]);
  });

  it("rejects removing a weapon with an empty id", () => {
    expect(() => loadout({ weapons: [Weapon.DAGGER] }).withoutWeapon("  ")).toThrow(RangeError);
  });

  it("rejects negative base in withArmorClassFormula", () => {
    expect(() => loadout().withArmorClassFormula({ base: -1, abilities: [] })).toThrow(RangeError);
  });

  it("rejects non-integer armor class bonus in plusArmorClass", () => {
    expect(() => loadout().plusArmorClass(1.5)).toThrow(RangeError);
  });

  it("rejects non-integer armor class penalty in minusArmorClass", () => {
    expect(() => loadout().minusArmorClass(1.5)).toThrow(RangeError);
  });
});
