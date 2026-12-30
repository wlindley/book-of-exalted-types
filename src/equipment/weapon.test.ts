import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { DamageType, damage } from "../damage/index.js";
import { D6, D8, D10, dice } from "../dice/index.js";
import { abilityScores } from "../testing/ability-check.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_WEAPON_CATEGORIES,
  ALL_WEAPON_PROPERTIES,
  ALL_WEAPON_RANGE_KINDS,
  Weapon,
  WeaponCategory,
  WeaponMastery,
  WeaponProperty,
  WeaponRangeKind,
  weaponMastery,
} from "./index.js";

describe("Weapon", () => {
  it("exposes frozen ALL_WEAPON_CATEGORIES", () => {
    expect(ALL_WEAPON_CATEGORIES).toEqual([WeaponCategory.SIMPLE, WeaponCategory.MARTIAL]);
    expect(Object.isFrozen(ALL_WEAPON_CATEGORIES)).toBe(true);
  });

  it("exposes frozen ALL_WEAPON_RANGE_KINDS", () => {
    expect(ALL_WEAPON_RANGE_KINDS).toEqual([WeaponRangeKind.MELEE, WeaponRangeKind.RANGED]);
    expect(Object.isFrozen(ALL_WEAPON_RANGE_KINDS)).toBe(true);
  });

  it("exposes all 10 SRD properties in frozen ALL_WEAPON_PROPERTIES", () => {
    expect(ALL_WEAPON_PROPERTIES).toEqual([
      WeaponProperty.AMMUNITION,
      WeaponProperty.FINESSE,
      WeaponProperty.HEAVY,
      WeaponProperty.LIGHT,
      WeaponProperty.LOADING,
      WeaponProperty.RANGE,
      WeaponProperty.REACH,
      WeaponProperty.THROWN,
      WeaponProperty.TWO_HANDED,
      WeaponProperty.VERSATILE,
    ]);
    expect(Object.isFrozen(ALL_WEAPON_PROPERTIES)).toBe(true);
  });

  it("constructs a custom magic weapon with normalized baseId and multi-type damage", () => {
    const primary = damage(dice(1, D8), DamageType.SLASHING).plus(dice(2, D6), DamageType.FIRE);
    const versatile = damage(dice(1, D10), DamageType.SLASHING).plus(dice(2, D6), DamageType.FIRE);
    const flameTongue = new Weapon({
      id: "  Flame-Tongue-Longsword ",
      baseId: "  Longsword ",
      name: "Flame Tongue Longsword",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.MELEE,
      damage: primary,
      versatileDamage: versatile,
      properties: [WeaponProperty.VERSATILE, WeaponProperty.VERSATILE],
      mastery: weaponMastery("  Sap "),
      weightLb: 3,
    });
    expect(flameTongue.id).toBe("flame-tongue-longsword");
    expect(flameTongue.baseId).toBe("longsword");
    expect(flameTongue.name).toBe("Flame Tongue Longsword");
    expect(flameTongue.damage).toBe(primary);
    expect(flameTongue.versatileDamage).toBe(versatile);
    expect(flameTongue.properties).toEqual([WeaponProperty.VERSATILE]);
    expect(flameTongue.mastery).toBe(WeaponMastery.SAP);
    expect(flameTongue.weightLb).toBe(3);
    expect(flameTongue.costCp).toBeUndefined();
  });

  it("freezes constructed Weapon instances and nested properties", () => {
    expect(Object.isFrozen(Weapon.LONGBOW)).toBe(true);
    expect(Object.isFrozen(Weapon.LONGBOW.properties)).toBe(true);
    expect(Weapon.LONGBOW.range).toBeDefined();
    expect(Object.isFrozen(Weapon.LONGBOW.range)).toBe(true);
  });

  it("defaults twoHanded to always when Two-Handed property is present", () => {
    expect(Weapon.GREATSWORD.twoHanded).toBe("always");
  });

  it("marks Lance as twoHanded only when unmounted", () => {
    expect(Weapon.LANCE.twoHanded).toBe("unmounted");
    expect(Weapon.LANCE.hasProperty(WeaponProperty.TWO_HANDED)).toBe(true);
  });

  it("rejects twoHanded when WeaponProperty.TWO_HANDED is absent", () => {
    expect(
      () =>
        new Weapon({
          id: "bad-lance",
          name: "Bad Lance",
          category: WeaponCategory.MARTIAL,
          rangeKind: WeaponRangeKind.MELEE,
          damage: damage(dice(1, D10), DamageType.PIERCING),
          twoHanded: "unmounted",
          weightLb: 6,
        }),
    ).toThrow(RangeError);
  });

  it("applies Heavy disadvantage to melee weapons when Strength is below 13", () => {
    expect(Weapon.GREATSWORD.hasHeavyDisadvantageFor(abilityScores({ [Ability.STR]: 12 }))).toBe(true);
  });

  it("does not apply Heavy disadvantage to melee weapons when Strength is at least 13", () => {
    expect(Weapon.GREATSWORD.hasHeavyDisadvantageFor(abilityScores({ [Ability.STR]: 13 }))).toBe(false);
  });

  it("applies Heavy disadvantage to ranged weapons when Dexterity is below 13", () => {
    expect(Weapon.LONGBOW.hasHeavyDisadvantageFor(abilityScores({ [Ability.DEX]: 12 }))).toBe(true);
  });

  it("does not apply Heavy disadvantage to ranged weapons when Dexterity is at least 13", () => {
    expect(Weapon.LONGBOW.hasHeavyDisadvantageFor(abilityScores({ [Ability.DEX]: 13 }))).toBe(false);
  });

  it("does not apply Heavy disadvantage to non-Heavy weapons", () => {
    expect(Weapon.LONGSWORD.hasHeavyDisadvantageFor(abilityScores({ [Ability.STR]: 8 }))).toBe(false);
  });

  it("provides all 38 SRD 5.2.1 weapon presets with accurate edge cases", () => {
    expect(Weapon.SRD_ALL).toHaveLength(38);
    expect(Weapon.DART.weightLb).toBe(0.25);
    expect(Weapon.SLING.weightLb).toBe(0);
    expect(Weapon.BLOWGUN.damage.doubleDice().roll(sequenceRng([])).total).toBe(1);
    expect(Weapon.PISTOL.range).toEqual({ normal: 30, long: 90 });
    expect(Weapon.MUSKET.ammunitionType).toBe("Bullet");
  });

  it("serializes Weapon to plain JSON", () => {
    const json = JSON.parse(JSON.stringify(Weapon.LONGSWORD));
    expect(json.id).toBe("longsword");
    expect(json.baseId).toBe("longsword");
    expect(json.name).toBe("Longsword");
    expect(json.properties).toEqual([WeaponProperty.VERSATILE]);
    expect(json.mastery).toBe("sap");
    expect(json.damage.components).toHaveLength(1);
    expect(json.versatileDamage.components).toHaveLength(1);
    expect(json.weightLb).toBe(3);
    expect(json.costCp).toBe(1500);
  });

  it("rejects an empty weapon id", () => {
    expect(
      () =>
        new Weapon({
          id: " ",
          name: "Club",
          category: WeaponCategory.SIMPLE,
          rangeKind: WeaponRangeKind.MELEE,
          damage: damage(dice(1, D6), DamageType.BLUDGEONING),
          weightLb: 2,
        }),
    ).toThrow(RangeError);
  });

  it("rejects a range where long is less than normal", () => {
    expect(
      () =>
        new Weapon({
          id: "bad-bow",
          name: "Bad Bow",
          category: WeaponCategory.SIMPLE,
          rangeKind: WeaponRangeKind.RANGED,
          damage: damage(dice(1, D6), DamageType.PIERCING),
          range: { normal: 80, long: 60 },
          weightLb: 2,
        }),
    ).toThrow(RangeError);
  });

  it("rejects an empty ammunitionType", () => {
    expect(
      () =>
        new Weapon({
          id: "bad-sling",
          name: "Bad Sling",
          category: WeaponCategory.SIMPLE,
          rangeKind: WeaponRangeKind.RANGED,
          damage: damage(dice(1, D6), DamageType.BLUDGEONING),
          ammunitionType: "  ",
          weightLb: 0,
        }),
    ).toThrow(RangeError);
  });
});
