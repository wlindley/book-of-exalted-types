import { describe, expect, expectTypeOf, it } from "vitest";
import {
  DamageType,
  STANDARD_DAMAGE_TYPES,
  damageType,
  isStandardDamageType,
  type StandardDamageType,
} from "./index.js";

describe("DamageType and damageType()", () => {
  it("exposes all 13 SRD 5.2.1 standard damage types", () => {
    expect(STANDARD_DAMAGE_TYPES).toEqual([
      "acid",
      "bludgeoning",
      "cold",
      "fire",
      "force",
      "lightning",
      "necrotic",
      "piercing",
      "poison",
      "psychic",
      "radiant",
      "slashing",
      "thunder",
    ]);
  });

  it("exposes frozen DamageType constants matching STANDARD_DAMAGE_TYPES", () => {
    expect(Object.isFrozen(DamageType)).toBe(true);
    expect(Object.values(DamageType)).toEqual(STANDARD_DAMAGE_TYPES);
    expect(DamageType.FIRE).toBe("fire");
    expect(DamageType.BLUDGEONING).toBe("bludgeoning");
  });

  it("preserves an exact 13-element tuple type on STANDARD_DAMAGE_TYPES", () => {
    expectTypeOf(STANDARD_DAMAGE_TYPES).toEqualTypeOf<
      readonly [
        "acid",
        "bludgeoning",
        "cold",
        "fire",
        "force",
        "lightning",
        "necrotic",
        "piercing",
        "poison",
        "psychic",
        "radiant",
        "slashing",
        "thunder",
      ]
    >();
  });

  it("freezes STANDARD_DAMAGE_TYPES", () => {
    expect(Object.isFrozen(STANDARD_DAMAGE_TYPES)).toBe(true);
  });

  it("distinguishes standard and custom damage types with isStandardDamageType", () => {
    const standard: DamageType = damageType("Fire");
    const custom: DamageType = damageType("hellfire");

    expect(isStandardDamageType(DamageType.FIRE)).toBe(true);
    expect(isStandardDamageType(standard)).toBe(true);
    expect(isStandardDamageType(custom)).toBe(false);
    expect(isStandardDamageType(damageType("toString"))).toBe(false);
    if (isStandardDamageType(standard)) {
      expectTypeOf(standard).toEqualTypeOf<StandardDamageType>();
    }
  });

  it("creates a custom damage type", () => {
    const custom: DamageType = damageType("hellfire");

    expect(custom).toBe("hellfire");
  });

  it("trims and lowercases damage type names", () => {
    expect(damageType("  HellFire \t\n ")).toBe("hellfire");
  });

  it("normalizes standard names to match standard literals", () => {
    expect(damageType("Fire") === "fire").toBe(true);
    expect(damageType(" SLASHING ") === "slashing").toBe(true);
  });

  it("preserves internal spaces and punctuation", () => {
    expect(damageType("Cold Iron")).toBe("cold iron");
    expect(damageType("Necrotic-2")).toBe("necrotic-2");
  });

  it("collapses internal whitespace to a single space", () => {
    expect(damageType("Cold   Iron")).toBe("cold iron");
    expect(damageType("Cold\t\nIron")).toBe("cold iron");
  });

  it("throws RangeError for an empty string", () => {
    expect(() => damageType("")).toThrow(RangeError);
  });

  it.each(["   ", "\t\n\r", "\u00A0"])(
    "throws RangeError for whitespace-only input %j",
    (input) => {
      expect(() => damageType(input)).toThrow(RangeError);
    },
  );

  it.each([null, undefined, 42])(
    "throws TypeError for non-string input %j",
    (input) => {
      expect(() => damageType(input as never)).toThrow(new TypeError("DamageType must be a string"));
    },
  );
});
