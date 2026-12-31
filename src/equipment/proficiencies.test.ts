import { describe, expect, it } from "vitest";
import { DamageType, damage } from "../damage/index.js";
import { D6, D8, dice } from "../dice/index.js";
import {
  Armor,
  ArmorCategory,
  EquipmentProficiencies,
  Tool,
  Weapon,
  WeaponCategory,
  WeaponRangeKind,
  equipmentProficiencies,
  tool,
} from "./index.js";

function makeCustomWeapon(options: { readonly id: string; readonly baseId: string }): Weapon {
  return new Weapon({
    id: options.id,
    baseId: options.baseId,
    name: "Custom Weapon",
    category: WeaponCategory.MARTIAL,
    rangeKind: WeaponRangeKind.MELEE,
    damage: damage(dice(1, D8), DamageType.SLASHING).plus(dice(2, D6), DamageType.FIRE),
    weightLb: 3,
  });
}

describe("EquipmentProficiencies", () => {
  it("returns a shared empty frozen instance from equipmentProficiencies()", () => {
    const empty = equipmentProficiencies();
    expect(empty.armorCategories).toEqual([]);
    expect(empty.shields).toBe(false);
    expect(empty.weaponCategories).toEqual([]);
    expect(empty.weapons).toEqual([]);
    expect(empty.weaponMasteries).toEqual([]);
    expect(empty.tools).toEqual([]);
    expect(equipmentProficiencies()).toBe(empty);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(Object.isFrozen(empty.armorCategories)).toBe(true);
    expect(Object.isFrozen(empty.weaponCategories)).toBe(true);
    expect(Object.isFrozen(empty.weapons)).toBe(true);
    expect(Object.isFrozen(empty.weaponMasteries)).toBe(true);
    expect(Object.isFrozen(empty.tools)).toBe(true);
  });

  it("constructs EquipmentProficiencies from an init object", () => {
    const profs = equipmentProficiencies({ armorCategories: [ArmorCategory.MEDIUM], shields: true });
    expect(profs.armorCategories).toEqual([ArmorCategory.MEDIUM]);
    expect(profs.shields).toBe(true);
  });

  it("freezes all arrays on partial EquipmentProficiencies instances", () => {
    const profs = equipmentProficiencies()
      .withArmorTraining(ArmorCategory.LIGHT)
      .withWeapon(Weapon.LONGSWORD)
      .withTool(Tool.THIEVES_TOOLS);
    expect(Object.isFrozen(profs)).toBe(true);
    expect(Object.isFrozen(profs.armorCategories)).toBe(true);
    expect(Object.isFrozen(profs.weaponCategories)).toBe(true);
    expect(Object.isFrozen(profs.weapons)).toBe(true);
    expect(Object.isFrozen(profs.weaponMasteries)).toBe(true);
    expect(Object.isFrozen(profs.tools)).toBe(true);
  });

  it("checks armor training by category and by Armor instance", () => {
    const profs = equipmentProficiencies().withArmorTraining([ArmorCategory.LIGHT, ArmorCategory.MEDIUM]);
    expect(profs.armorCategories).toEqual([ArmorCategory.LIGHT, ArmorCategory.MEDIUM]);
    expect(profs.hasArmorTraining(ArmorCategory.LIGHT)).toBe(true);
    expect(profs.hasArmorTraining(Armor.BREASTPLATE)).toBe(true);
    expect(profs.hasArmorTraining(Armor.CHAIN_MAIL)).toBe(false);
  });

  it("enables shield training via withShieldTraining()", () => {
    expect(equipmentProficiencies().withShieldTraining().shields).toBe(true);
  });

  it("disables shield training via withoutShieldTraining()", () => {
    expect(equipmentProficiencies().withShieldTraining().withoutShieldTraining().shields).toBe(false);
  });

  it("returns the same frozen instance when withShieldTraining is already enabled", () => {
    const trained = equipmentProficiencies().withShieldTraining();
    expect(trained.withShieldTraining()).toBe(trained);
  });

  it("returns the same frozen instance when withoutShieldTraining is already disabled", () => {
    const untrained = equipmentProficiencies();
    expect(untrained.withoutShieldTraining()).toBe(untrained);
  });

  it("matches weapon proficiency by category", () => {
    const profs = equipmentProficiencies().withWeaponCategory(WeaponCategory.SIMPLE);
    expect(profs.weaponCategories).toEqual([WeaponCategory.SIMPLE]);
    expect(profs.isProficientWithWeapon(Weapon.DAGGER)).toBe(true);
    expect(profs.isProficientWithWeapon(Weapon.LONGSWORD)).toBe(false);
  });

  it("matches weapon proficiency by normalized baseId for magic variants", () => {
    const profs = equipmentProficiencies().withWeapon([Weapon.LONGSWORD, "  Rapier "]);
    const flameTongue = makeCustomWeapon({ id: "flame-tongue-longsword", baseId: "longsword" });
    expect(profs.weapons).toEqual(["longsword", "rapier"]);
    expect(profs.isProficientWithWeapon(flameTongue)).toBe(true);
    expect(profs.isProficientWithWeapon("rapier")).toBe(true);
    expect(profs.isProficientWithWeapon("greataxe")).toBe(false);
  });

  it("matches weapon mastery by normalized baseId for magic variants", () => {
    const profs = equipmentProficiencies().withWeaponMastery([Weapon.LONGSWORD, "  Shortbow "]);
    const flameTongue = makeCustomWeapon({ id: "flame-tongue-longsword", baseId: "longsword" });
    expect(profs.weaponMasteries).toEqual(["longsword", "shortbow"]);
    expect(profs.hasWeaponMastery(flameTongue)).toBe(true);
    expect(profs.hasWeaponMastery("shortbow")).toBe(true);
    expect(profs.hasWeaponMastery(Weapon.DAGGER)).toBe(false);
  });

  it("preserves all fields across chained builder updates", () => {
    const profs = equipmentProficiencies()
      .withArmorTraining(ArmorCategory.HEAVY)
      .withShieldTraining()
      .withWeaponCategory(WeaponCategory.MARTIAL)
      .withWeapon(Weapon.DAGGER)
      .withWeaponMastery(Weapon.LONGSWORD)
      .withTool(Tool.SMITHS_TOOLS)
      .withArmorTraining(ArmorCategory.LIGHT);
    expect(profs.armorCategories).toEqual([ArmorCategory.HEAVY, ArmorCategory.LIGHT]);
    expect(profs.shields).toBe(true);
    expect(profs.weaponCategories).toEqual([WeaponCategory.MARTIAL]);
    expect(profs.weapons).toEqual(["dagger"]);
    expect(profs.weaponMasteries).toEqual(["longsword"]);
    expect(profs.tools).toEqual([Tool.SMITHS_TOOLS]);
  });

  it("returns the same frozen instance on duplicate withArmorTraining", () => {
    const profs = equipmentProficiencies().withArmorTraining(ArmorCategory.LIGHT);
    expect(profs.withArmorTraining(ArmorCategory.LIGHT)).toBe(profs);
  });

  it("returns the same frozen instance on duplicate withWeaponCategory", () => {
    const profs = equipmentProficiencies().withWeaponCategory(WeaponCategory.SIMPLE);
    expect(profs.withWeaponCategory(WeaponCategory.SIMPLE)).toBe(profs);
  });

  it("returns the same frozen instance on duplicate withWeapon", () => {
    const profs = equipmentProficiencies().withWeapon(Weapon.DAGGER);
    expect(profs.withWeapon(Weapon.DAGGER)).toBe(profs);
  });

  it("returns the same frozen instance on duplicate withWeaponMastery", () => {
    const profs = equipmentProficiencies().withWeaponMastery(Weapon.DAGGER);
    expect(profs.withWeaponMastery(Weapon.DAGGER)).toBe(profs);
  });

  it("returns the same frozen instance on duplicate withTool", () => {
    const profs = equipmentProficiencies().withTool(Tool.THIEVES_TOOLS);
    expect(profs.withTool(Tool.THIEVES_TOOLS)).toBe(profs);
  });

  it("matches normalized custom tool proficiency", () => {
    const profs = equipmentProficiencies().withTool(tool("  Airship Controls "));
    expect(profs.tools).toEqual([tool("airship controls")]);
    expect(profs.hasToolProficiency(tool("airship controls"))).toBe(true);
    expect(profs.hasToolProficiency(Tool.THIEVES_TOOLS)).toBe(false);
  });

  it("round-trips through JSON serialization", () => {
    const profs = new EquipmentProficiencies({
      armorCategories: [ArmorCategory.HEAVY],
      shields: true,
      weaponCategories: [WeaponCategory.MARTIAL],
      weapons: [Weapon.LONGSWORD],
      weaponMasteries: [Weapon.LONGSWORD],
      tools: [Tool.SMITHS_TOOLS],
    });
    const json = JSON.parse(JSON.stringify(profs));
    expect(new EquipmentProficiencies(json)).toEqual(profs);
  });
});
