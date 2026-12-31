import { describe, expect, it } from "vitest";
import {
  CreatureType,
  STANDARD_CREATURE_TYPES,
  creatureType,
  isStandardCreatureType,
} from "./index.js";

describe("CreatureType", () => {
  it("exposes all 14 SRD creature types as a frozen tuple", () => {
    expect(STANDARD_CREATURE_TYPES).toEqual([
      CreatureType.ABERRATION, CreatureType.BEAST, CreatureType.CELESTIAL,
      CreatureType.CONSTRUCT, CreatureType.DRAGON, CreatureType.ELEMENTAL,
      CreatureType.FEY, CreatureType.FIEND, CreatureType.GIANT,
      CreatureType.HUMANOID, CreatureType.MONSTROSITY, CreatureType.OOZE,
      CreatureType.PLANT, CreatureType.UNDEAD,
    ]);
    expect(Object.isFrozen(STANDARD_CREATURE_TYPES)).toBe(true);
    expect(Object.isFrozen(CreatureType)).toBe(true);
  });

  it.each(STANDARD_CREATURE_TYPES)("recognizes standard creature type %s", (standard) => {
    expect(isStandardCreatureType(standard)).toBe(true);
  });

  it("normalizes casing for custom creature types", () => {
    const custom = creatureType("  Living   Construct  ");
    expect(custom).toBe("living construct");
    expect(isStandardCreatureType(custom)).toBe(false);
  });

  it("normalizes matching names to standard creature types", () => {
    expect(isStandardCreatureType(creatureType("  HUMANOID "))).toBe(true);
  });

  it("rejects empty creature type names", () => {
    expect(() => creatureType("")).toThrow(RangeError);
  });

  it("rejects whitespace-only creature type names", () => {
    expect(() => creatureType("   ")).toThrow(RangeError);
  });
});
