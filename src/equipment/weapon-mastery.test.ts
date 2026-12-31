import { describe, expect, it } from "vitest";
import {
  STANDARD_WEAPON_MASTERIES,
  WeaponMastery,
  isStandardWeaponMastery,
  weaponMastery,
} from "./index.js";

describe("WeaponMastery", () => {
  it("exposes all 8 SRD 5.2.1 standard weapon masteries", () => {
    expect(STANDARD_WEAPON_MASTERIES).toEqual([
      WeaponMastery.CLEAVE,
      WeaponMastery.GRAZE,
      WeaponMastery.NICK,
      WeaponMastery.PUSH,
      WeaponMastery.SAP,
      WeaponMastery.SLOW,
      WeaponMastery.TOPPLE,
      WeaponMastery.VEX,
    ]);
  });

  it("freezes STANDARD_WEAPON_MASTERIES", () => {
    expect(Object.isFrozen(STANDARD_WEAPON_MASTERIES)).toBe(true);
  });

  it("normalizes casing and whitespace in weaponMastery()", () => {
    expect(weaponMastery("  Shield  Bash ")).toBe("shield bash");
  });

  it("identifies standard masteries with isStandardWeaponMastery", () => {
    expect(isStandardWeaponMastery(WeaponMastery.SAP)).toBe(true);
  });

  it("identifies custom masteries as non-standard", () => {
    expect(isStandardWeaponMastery(weaponMastery("disarm"))).toBe(false);
  });

  it("rejects an empty weapon mastery name", () => {
    expect(() => weaponMastery("   ")).toThrow(RangeError);
  });
});
