import { describe, expect, it } from "vitest";
import {
  STANDARD_DAMAGE_TYPES,
  damageType,
  type DamageType,
} from "./index.js";

describe("DamageType and damageType()", () => {
  it("exposes all 13 SRD 5.2.1 standard damage types as a frozen list", () => {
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
    expect(Object.isFrozen(STANDARD_DAMAGE_TYPES)).toBe(true);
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

  it("throws RangeError for an empty string", () => {
    expect(() => damageType("")).toThrow(RangeError);
  });

  it("throws RangeError for whitespace-only input", () => {
    expect(() => damageType("   ")).toThrow(RangeError);
    expect(() => damageType("\t\n\r")).toThrow(RangeError);
    expect(() => damageType("\u00A0")).toThrow(RangeError);
  });
});
