import { describe, expect, expectTypeOf, it } from "vitest";
import {
  DamageTag,
  STANDARD_DAMAGE_TAGS,
  damageTag,
  isStandardDamageTag,
  type DamageType,
  type StandardDamageTag,
} from "./index.js";

describe("DamageTag and damageTag()", () => {
  it("exposes all 7 built-in damage tags", () => {
    expect(STANDARD_DAMAGE_TAGS).toEqual([
      "weapon",
      "spell",
      "unarmed",
      "magical",
      "silvered",
      "adamantine",
      "sneak attack",
    ]);
  });

  it("exposes frozen DamageTag constants matching STANDARD_DAMAGE_TAGS", () => {
    expect(Object.isFrozen(DamageTag)).toBe(true);
    expect(Object.values(DamageTag)).toEqual(STANDARD_DAMAGE_TAGS);
    expect(DamageTag.WEAPON).toBe("weapon");
    expect(DamageTag.SNEAK_ATTACK).toBe("sneak attack");
  });

  it("preserves an exact 7-element tuple type on STANDARD_DAMAGE_TAGS", () => {
    expectTypeOf(STANDARD_DAMAGE_TAGS).toEqualTypeOf<
      readonly [
        "weapon",
        "spell",
        "unarmed",
        "magical",
        "silvered",
        "adamantine",
        "sneak attack",
      ]
    >();
  });

  it("freezes STANDARD_DAMAGE_TAGS", () => {
    expect(Object.isFrozen(STANDARD_DAMAGE_TAGS)).toBe(true);
  });

  it("distinguishes standard and custom damage tags with isStandardDamageTag", () => {
    const standard: DamageTag = damageTag("Sneak Attack");
    const custom: DamageTag = damageTag("hex");

    expect(isStandardDamageTag(DamageTag.SNEAK_ATTACK)).toBe(true);
    expect(isStandardDamageTag(standard)).toBe(true);
    expect(isStandardDamageTag(custom)).toBe(false);
    expect(isStandardDamageTag(damageTag("toString"))).toBe(false);
    if (isStandardDamageTag(standard)) {
      expectTypeOf(standard).toEqualTypeOf<StandardDamageTag>();
    }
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
    expect(damageTag(" SNEAK ATTACK ") === "sneak attack").toBe(true);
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

  it("collapses internal whitespace to a single space to match standard tags", () => {
    expect(damageTag("Sneak   Attack")).toBe("sneak attack");
    expect(damageTag("Sneak\t\nAttack")).toBe("sneak attack");
  });

  it("throws RangeError for an empty string", () => {
    expect(() => damageTag("")).toThrow(RangeError);
  });

  it.each(["   ", "\t\n\r", "\u00A0"])(
    "throws RangeError for whitespace-only input %j",
    (input) => {
      expect(() => damageTag(input)).toThrow(RangeError);
    },
  );

  it.each([null, undefined, 42])(
    "throws TypeError for non-string input %j",
    (input) => {
      expect(() => damageTag(input as never)).toThrow(new TypeError("DamageTag must be a string"));
    },
  );
});
