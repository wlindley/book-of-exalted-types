import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { Armor, Shield, Tool, Weapon, equipmentProficiencies, tool } from "../equipment/index.js";
import { loadout, type Loadout } from "./index.js";

describe("Loadout builders", () => {
  it("defaults weapons and tools to empty frozen arrays", () => {
    const empty = loadout();
    expect(empty.weapons).toEqual([]);
    expect(empty.tools).toEqual([]);
    expect(Object.isFrozen(empty.weapons)).toBe(true);
    expect(Object.isFrozen(empty.tools)).toBe(true);
  });

  it("equips armor while preserving other fields", () => {
    const armored = loadout().withShield(Shield.STANDARD).withWeapon(Weapon.LONGSWORD).withArmor(Armor.PLATE);
    expect(armored.armor).toBe(Armor.PLATE);
    expect(armored.shield).toBe(Shield.STANDARD);
    expect(armored.weapons).toEqual([Weapon.LONGSWORD]);
  });

  it("removes equipped armor via withoutArmor", () => {
    expect(loadout().withArmor(Armor.PLATE).withoutArmor().armor).toBeUndefined();
  });

  it("equips a shield while preserving other fields", () => {
    const shielded = loadout().withArmor(Armor.LEATHER).withShield(Shield.STANDARD);
    expect(shielded.shield).toBe(Shield.STANDARD);
    expect(shielded.armor).toBe(Armor.LEATHER);
  });

  it("removes an equipped shield via withoutShield", () => {
    expect(loadout().withShield(Shield.STANDARD).withoutShield().shield).toBeUndefined();
  });

  it("adds weapons deduplicating repeated ids while preserving other fields", () => {
    const armed = loadout()
      .withArmor(Armor.LEATHER)
      .withWeapon(Weapon.LONGSWORD)
      .withWeapon([Weapon.LONGSWORD, Weapon.DAGGER, Weapon.DAGGER]);
    expect(armed.weapons).toEqual([Weapon.LONGSWORD, Weapon.DAGGER]);
    expect(armed.armor).toBe(Armor.LEATHER);
  });

  it("replaces an existing weapon in place when sharing the same id", () => {
    const upgraded = new Weapon({
      id: Weapon.DAGGER.id, baseId: Weapon.DAGGER.baseId, name: "Dagger +1",
      category: Weapon.DAGGER.category, rangeKind: Weapon.DAGGER.rangeKind,
      damage: Weapon.DAGGER.damage, weightLb: Weapon.DAGGER.weightLb,
    });
    const armed = loadout().withWeapon([Weapon.LONGSWORD, Weapon.DAGGER]);
    expect(armed.withWeapon(upgraded).weapons).toEqual([Weapon.LONGSWORD, upgraded]);
  });

  it("removes one or more weapons by instance or normalized id", () => {
    const armed = loadout().withWeapon([Weapon.LONGSWORD, Weapon.DAGGER]).withArmor(Armor.LEATHER);
    expect(armed.withoutWeapon(Weapon.LONGSWORD).weapons).toEqual([Weapon.DAGGER]);
    expect(armed.withoutWeapon("  DAGGER ").armor).toBe(Armor.LEATHER);
    expect(armed.withoutWeapon([Weapon.LONGSWORD, "dagger"]).weapons).toEqual([]);
  });

  it("adds normalized tools deduplicating in order while preserving other fields", () => {
    const kit = loadout()
      .withTool(Tool.THIEVES_TOOLS)
      .withArmor(Armor.LEATHER)
      .withTool([Tool.THIEVES_TOOLS, tool("  Herbalism   Kit ")]);
    expect(kit.tools).toEqual([Tool.THIEVES_TOOLS, Tool.HERBALISM_KIT]);
    expect(kit.armor).toBe(Armor.LEATHER);
  });

  it("removes one or more matching tools", () => {
    const kit = loadout().withTool([Tool.THIEVES_TOOLS, Tool.HERBALISM_KIT]);
    expect(kit.withoutTool(Tool.THIEVES_TOOLS).tools).toEqual([Tool.HERBALISM_KIT]);
    expect(kit.withoutTool([Tool.THIEVES_TOOLS, Tool.HERBALISM_KIT]).tools).toEqual([]);
  });

  it("updates proficiencies while preserving other fields", () => {
    const profs = equipmentProficiencies().withShieldTraining();
    const updated = loadout().withWeapon(Weapon.DAGGER).withProficiencies(profs);
    expect(updated.proficiencies).toBe(profs);
    expect(updated.weapons).toEqual([Weapon.DAGGER]);
  });

  it("appends deeply frozen armor class formulas while preserving other fields", () => {
    const formula = { label: "Mage Armor", base: 13, abilities: [Ability.DEX], requiresUnarmored: true };
    const updated = loadout().withWeapon(Weapon.DAGGER).withArmorClassFormula(formula);
    expect(updated.armorClassFormulas).toEqual([formula]);
    expect(Object.isFrozen(updated.armorClassFormulas[0])).toBe(true);
    expect(updated.weapons).toEqual([Weapon.DAGGER]);
  });

  it("appends positive armor class bonuses via plusArmorClass", () => {
    const base = loadout().withWeapon(Weapon.DAGGER);
    const buffed = base.plusArmorClass(2, "Shield of Faith");
    expect(buffed.armorClassBonuses).toEqual([{ value: 2, source: "Shield of Faith" }]);
    expect(buffed.weapons).toEqual([Weapon.DAGGER]);
    expect(base.plusArmorClass(1).armorClassBonuses).toEqual([{ value: 1 }]);
  });

  it("appends negative armor class penalties via minusArmorClass", () => {
    const base = loadout().withWeapon(Weapon.DAGGER);
    expect(base.minusArmorClass(1, "Rust").armorClassBonuses).toEqual([{ value: -1, source: "Rust" }]);
  });

  const armedKit = loadout()
    .withArmor(Armor.PLATE)
    .withShield(Shield.STANDARD)
    .withWeapon(Weapon.DAGGER)
    .withTool(Tool.THIEVES_TOOLS)
    .withProficiencies(equipmentProficiencies().withShieldTraining());
  it.each<[string, Loadout, (target: Loadout) => Loadout]>([
    ["withArmor with same armor", armedKit, (l) => l.withArmor(Armor.PLATE)],
    ["withoutArmor when unarmored", loadout(), (l) => l.withoutArmor()],
    ["withShield with same shield", armedKit, (l) => l.withShield(Shield.STANDARD)],
    ["withoutShield when absent", loadout(), (l) => l.withoutShield()],
    ["withWeapon with existing reference", armedKit, (l) => l.withWeapon(Weapon.DAGGER)],
    ["withWeapon with empty array", armedKit, (l) => l.withWeapon([])],
    ["withoutWeapon with absent weapon", armedKit, (l) => l.withoutWeapon(Weapon.CLUB)],
    ["withTool with existing tool", armedKit, (l) => l.withTool(Tool.THIEVES_TOOLS)],
    ["withTool with empty array", armedKit, (l) => l.withTool([])],
    ["withoutTool with absent tool", armedKit, (l) => l.withoutTool(Tool.SMITHS_TOOLS)],
    ["withProficiencies with same reference", armedKit, (l) => l.withProficiencies(armedKit.proficiencies)],
    ["plusArmorClass with zero", armedKit, (l) => l.plusArmorClass(0)],
    ["minusArmorClass with zero", armedKit, (l) => l.minusArmorClass(0)],
  ])("returns the same instance on no-op %s", (_label, initial, update) => {
    expect(update(initial)).toBe(initial);
  });

  it("serializes weapons and tools via JSON.stringify", () => {
    const json = JSON.parse(JSON.stringify(loadout().withWeapon(Weapon.DAGGER).withTool(Tool.THIEVES_TOOLS)));
    expect(json.weapons[0].id).toBe(Weapon.DAGGER.id);
    expect(json.tools).toEqual([Tool.THIEVES_TOOLS]);
  });

  it("rejects removing a weapon with an empty id", () => {
    expect(() => loadout().withWeapon(Weapon.DAGGER).withoutWeapon("  ")).toThrow(RangeError);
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
