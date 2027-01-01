import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { DamageType, damage } from "../damage/index.js";
import { D6, D8, D10, dice } from "../dice/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  ALL_WEAPON_CATEGORIES,
  ALL_WEAPON_RANGE_KINDS,
  STANDARD_WEAPON_PROPERTIES,
  Weapon,
  WeaponCategory,
  WeaponMastery,
  WeaponProperty,
  WeaponRangeKind,
  equipmentProficiencies,
  isStandardWeaponProperty,
  weaponMastery,
  weaponProperty,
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

  it("exposes all 10 SRD properties in frozen STANDARD_WEAPON_PROPERTIES", () => {
    expect(STANDARD_WEAPON_PROPERTIES).toEqual([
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
    expect(Object.isFrozen(STANDARD_WEAPON_PROPERTIES)).toBe(true);
  });

  it("normalizes custom weapon properties and distinguishes standard from custom", () => {
    const custom = weaponProperty("  Burst  Fire ");
    expect(custom).toBe("burst fire");
    expect(isStandardWeaponProperty(WeaponProperty.FINESSE)).toBe(true);
    expect(isStandardWeaponProperty(custom)).toBe(false);
  });

  it("supports custom weapon properties on Weapon and hasProperty", () => {
    const rifle = new Weapon({
      id: "hunting-rifle",
      name: "Hunting Rifle",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.RANGED,
      damage: damage(dice(2, D10), DamageType.PIERCING),
      properties: [WeaponProperty.TWO_HANDED, weaponProperty("  Reload ")],
      weightLb: 8,
    });
    expect(rifle.hasProperty(weaponProperty("reload"))).toBe(true);
    expect(rifle.hasProperty(weaponProperty("burst fire"))).toBe(false);
  });

  it("rejects an empty weapon property name", () => {
    expect(() => weaponProperty("   ")).toThrow(RangeError);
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
    const bow = new Weapon({
      id: "longbow",
      name: "Longbow",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.RANGED,
      damage: damage(dice(1, D8), DamageType.PIERCING),
      properties: [WeaponProperty.AMMUNITION, WeaponProperty.RANGE, WeaponProperty.HEAVY, WeaponProperty.TWO_HANDED],
      range: { normal: 150, long: 600 },
      ammunitionType: "Arrow",
      weightLb: 2,
      costCp: 5000,
    });
    expect(Object.isFrozen(bow)).toBe(true);
    expect(Object.isFrozen(bow.properties)).toBe(true);
    expect(bow.range).toBeDefined();
    expect(Object.isFrozen(bow.range)).toBe(true);
  });

  it("defaults twoHanded to always when Two-Handed property is present", () => {
    const greatsword = new Weapon({
      id: "greatsword",
      name: "Greatsword",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.MELEE,
      damage: damage(dice(2, D6), DamageType.SLASHING),
      properties: [WeaponProperty.HEAVY, WeaponProperty.TWO_HANDED],
      weightLb: 6,
    });
    expect(greatsword.twoHanded).toBe("always");
  });

  it("supports twoHanded unmounted mode when Two-Handed property is present", () => {
    const lance = new Weapon({
      id: "lance",
      name: "Lance",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.MELEE,
      damage: damage(dice(1, D10), DamageType.PIERCING),
      properties: [WeaponProperty.HEAVY, WeaponProperty.REACH, WeaponProperty.TWO_HANDED],
      twoHanded: "unmounted",
      weightLb: 6,
    });
    expect(lance.twoHanded).toBe("unmounted");
    expect(lance.hasProperty(WeaponProperty.TWO_HANDED)).toBe(true);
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
    const heavyMelee = new Weapon({
      id: "greatsword",
      name: "Greatsword",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.MELEE,
      damage: damage(dice(2, D6), DamageType.SLASHING),
      properties: [WeaponProperty.HEAVY],
      weightLb: 6,
    });
    expect(heavyMelee.hasHeavyDisadvantageFor(abilityScores({ [Ability.STR]: 12 }))).toBe(true);
    expect(heavyMelee.hasHeavyDisadvantageFor(abilityScores({ [Ability.STR]: 13 }))).toBe(false);
  });

  it("applies Heavy disadvantage to ranged weapons when Dexterity is below 13", () => {
    const heavyRanged = new Weapon({
      id: "longbow",
      name: "Longbow",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.RANGED,
      damage: damage(dice(1, D8), DamageType.PIERCING),
      properties: [WeaponProperty.HEAVY],
      weightLb: 2,
    });
    expect(heavyRanged.hasHeavyDisadvantageFor(abilityScores({ [Ability.DEX]: 12 }))).toBe(true);
    expect(heavyRanged.hasHeavyDisadvantageFor(abilityScores({ [Ability.DEX]: 13 }))).toBe(false);
  });

  it("does not apply Heavy disadvantage to non-Heavy weapons", () => {
    const sword = new Weapon({
      id: "longsword",
      name: "Longsword",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.MELEE,
      damage: damage(dice(1, D8), DamageType.SLASHING),
      weightLb: 3,
    });
    expect(sword.hasHeavyDisadvantageFor(abilityScores({ [Ability.STR]: 8 }))).toBe(false);
  });

  it("serializes Weapon to plain JSON", () => {
    const sword = new Weapon({
      id: "longsword",
      name: "Longsword",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.MELEE,
      damage: damage(dice(1, D8), DamageType.SLASHING),
      versatileDamage: damage(dice(1, D10), DamageType.SLASHING),
      properties: [WeaponProperty.VERSATILE],
      mastery: WeaponMastery.SAP,
      weightLb: 3,
      costCp: 1500,
    });
    const json = JSON.parse(JSON.stringify(sword));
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

  it("returns a frozen copy with normalized id while preserving baseId via withId", () => {
    const copy = Weapon.DAGGER.withId("  Dagger-Offhand ");
    expect(Object.isFrozen(copy)).toBe(true);
    expect(copy.id).toBe("dagger-offhand");
    expect(copy.baseId).toBe("dagger");
  });

  it("preserves all fields when copying a weapon with withId", () => {
    const custom = new Weapon({
      id: "flame-bow",
      baseId: "longbow",
      name: "Flame Longbow",
      category: WeaponCategory.MARTIAL,
      rangeKind: WeaponRangeKind.RANGED,
      damage: damage(dice(1, D8), DamageType.PIERCING),
      versatileDamage: damage(dice(1, D10), DamageType.PIERCING),
      properties: [WeaponProperty.AMMUNITION, WeaponProperty.TWO_HANDED, WeaponProperty.RANGE],
      range: { normal: 150, long: 600 },
      ammunitionType: "Arrows",
      twoHanded: "always",
      mastery: WeaponMastery.SLOW,
      weightLb: 2,
      costCp: 5000,
    });
    const copy = custom.withId("flame-bow-2");
    expect(copy.baseId).toBe("longbow");
    expect(copy.name).toBe("Flame Longbow");
    expect(copy.category).toBe(WeaponCategory.MARTIAL);
    expect(copy.rangeKind).toBe(WeaponRangeKind.RANGED);
    expect(copy.damage).toBe(custom.damage);
    expect(copy.versatileDamage).toBe(custom.versatileDamage);
    expect(copy.properties).toEqual(custom.properties);
    expect(copy.range).toEqual(custom.range);
    expect(copy.ammunitionType).toBe("Arrows");
    expect(copy.twoHanded).toBe("always");
    expect(copy.mastery).toBe(WeaponMastery.SLOW);
    expect(copy.weightLb).toBe(2);
    expect(copy.costCp).toBe(5000);
  });

  it("omits absent optional fields when copying with withId", () => {
    const bare = new Weapon({
      id: "stick",
      name: "Stick",
      category: WeaponCategory.SIMPLE,
      rangeKind: WeaponRangeKind.MELEE,
      damage: damage(dice(1, D6), DamageType.BLUDGEONING),
      weightLb: 1,
    });
    const copy = bare.withId("stick-2");
    expect(copy.versatileDamage).toBeUndefined();
    expect(copy.range).toBeUndefined();
    expect(copy.ammunitionType).toBeUndefined();
    expect(copy.twoHanded).toBeUndefined();
    expect(copy.mastery).toBeUndefined();
    expect(copy.costCp).toBeUndefined();
  });

  it("returns this when withId matches the current normalized id (no-op identity)", () => {
    const dagger = Weapon.DAGGER;
    expect(dagger.withId("  DAGGER ")).toBe(dagger);
  });

  it("rejects a blank id in withId", () => {
    expect(() => Weapon.DAGGER.withId("   ")).toThrow(RangeError);
  });

  it("preserves baseId proficiency matching after withId", () => {
    const offhand = Weapon.DAGGER.withId("dagger-offhand");
    const profs = equipmentProficiencies().withWeapon(Weapon.DAGGER);
    expect(profs.hasWeaponProficiency(offhand)).toBe(true);
  });

  it("preserves baseId mastery matching after withId", () => {
    const offhand = Weapon.DAGGER.withId("dagger-offhand");
    const profs = equipmentProficiencies().withWeaponMastery(Weapon.DAGGER);
    expect(profs.hasWeaponMastery(offhand)).toBe(true);
  });

  it("serializes a withId weapon to plain JSON preserving id, baseId, and weapon fields", () => {
    const offhand = Weapon.DAGGER.withId("dagger-offhand");
    const parsed = JSON.parse(JSON.stringify(offhand));
    expect(parsed).toEqual({
      ...JSON.parse(JSON.stringify(Weapon.DAGGER)),
      id: "dagger-offhand",
    });
  });
});
