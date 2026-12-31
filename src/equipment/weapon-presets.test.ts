import { describe, expect, it } from "vitest";
import { sequenceRng } from "../testing/sequence-rng.js";
import { Weapon, WeaponMastery, WeaponProperty } from "./index.js";

describe("Weapon SRD 5.2.1 presets", () => {
  it("exposes all 38 unique SRD 5.2.1 weapons in frozen Weapon.SRD_ALL", () => {
    expect(Weapon.SRD_ALL).toHaveLength(38);
    expect(new Set(Weapon.SRD_ALL.map((w) => w.id)).size).toBe(38);
    expect(Object.isFrozen(Weapon.SRD_ALL)).toBe(true);
  });

  it("defines Dart with 0.25 lb weight and Finesse/Thrown properties", () => {
    expect(Weapon.DART.weightLb).toBe(0.25);
    expect(Weapon.DART.hasProperty(WeaponProperty.FINESSE)).toBe(true);
    expect(Weapon.DART.hasProperty(WeaponProperty.THROWN)).toBe(true);
  });

  it("defines Sling with 0 lb weight and Bullet ammunition", () => {
    expect(Weapon.SLING.weightLb).toBe(0);
    expect(Weapon.SLING.ammunitionType).toBe("Bullet");
  });

  it("defines Blowgun with flat 1 Piercing damage unaffected by doubleDice", () => {
    expect(Weapon.BLOWGUN.damage.doubleDice().roll(sequenceRng([])).total).toBe(1);
    expect(Weapon.BLOWGUN.ammunitionType).toBe("Needle");
  });

  it("defines Lance as twoHanded only when unmounted", () => {
    expect(Weapon.LANCE.twoHanded).toBe("unmounted");
    expect(Weapon.LANCE.hasProperty(WeaponProperty.REACH)).toBe(true);
    expect(Weapon.LANCE.mastery).toBe(WeaponMastery.TOPPLE);
  });

  it("defines Pistol and Musket firearms with SRD 5.2.1 ranges and ammunition", () => {
    expect(Weapon.PISTOL.range).toEqual({ normal: 30, long: 90 });
    expect(Weapon.PISTOL.ammunitionType).toBe("Bullet");
    expect(Weapon.MUSKET.range).toEqual({ normal: 40, long: 120 });
    expect(Weapon.MUSKET.ammunitionType).toBe("Bullet");
  });
});
