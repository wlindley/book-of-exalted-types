import { describe, expect, expectTypeOf, it } from "vitest";
import {
  STANDARD_DAMAGE_TAGS,
  damageTag,
  type DamageTag,
  type DamageType,
} from "./index.js";

describe("DamageTag and damageTag()", () => {
  it("exposes all 7 built-in damage tags as a frozen list", () => {
    expect(STANDARD_DAMAGE_TAGS).toEqual([
      "weapon",
      "spell",
      "unarmed",
      "magical",
      "silvered",
      "adamantine",
      "sneak-attack",
    ]);
    expect(Object.isFrozen(STANDARD_DAMAGE_TAGS)).toBe(true);
  });

  it("creates a custom damage tag", () => {
    const custom: DamageTag = damageTag("hex");

    expect(custom).toBe("hex");
  });

  it("trims and lowercases damage tag names", () => {
    expect(damageTag("  Hex \t\n ")).toBe("hex");
  });

  it("normalizes built-in tag names to match standard literals", () => {
    expect(damageTag("Weapon") === "weapon").toBe(true);
    expect(damageTag(" SNEAK-ATTACK ") === "sneak-attack").toBe(true);
  });

  it("preserves internal spaces and punctuation", () => {
    expect(damageTag("Divine Smite")).toBe("divine smite");
    expect(damageTag("tier-2")).toBe("tier-2");
  });

  it("keeps DamageTag, DamageType, and plain string distinct at compile time", () => {
    expectTypeOf<DamageTag>().not.toExtend<DamageType>();
    expectTypeOf<DamageType>().not.toExtend<DamageTag>();
    expectTypeOf<string>().not.toExtend<DamageTag>();
    expectTypeOf<string>().not.toExtend<DamageType>();
  });

  it("throws RangeError for an empty string", () => {
    expect(() => damageTag("")).toThrow(RangeError);
  });

  it("throws RangeError for whitespace-only input", () => {
    expect(() => damageTag("   ")).toThrow(RangeError);
    expect(() => damageTag("\t\n\r")).toThrow(RangeError);
    expect(() => damageTag("\u00A0")).toThrow(RangeError);
  });
});
