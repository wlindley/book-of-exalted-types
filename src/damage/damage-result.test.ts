import { describe, expect, it } from "vitest";
import { D6, D8, RollResult } from "../dice/index.js";
import {
  DamageResult,
  damageTag,
  damageType,
  type DamageComponentResult,
} from "./index.js";

function rollOf(total: number): RollResult {
  return new RollResult([], total === 0 ? [] : [total]);
}

describe("DamageResult", () => {
  it("returns zero totals and empty collections for an empty result", () => {
    const result = new DamageResult([]);

    expect(result.components).toEqual([]);
    expect(result.byType.size).toBe(0);
    expect(result.totalOf("fire")).toBe(0);
    expect(result.total).toBe(0);
  });

  it("sums components by damage type while keeping components distinct", () => {
    const weaponRoll = new RollResult([{ die: D8, rolls: [5], sign: 1 }], [4]);
    const sneakRoll = new RollResult([{ die: D6, rolls: [3, 4], sign: 1 }], []);
    const fireRoll = new RollResult([{ die: D6, rolls: [6], sign: 1 }], []);
    const result = new DamageResult([
      { type: "slashing", tags: ["weapon"], roll: weaponRoll },
      { type: "slashing", tags: ["sneak-attack"], roll: sneakRoll },
      { type: "fire", tags: ["weapon", "magical"], roll: fireRoll },
    ]);

    expect(result.components).toHaveLength(3);
    expect([...result.byType.entries()]).toEqual([
      ["slashing", 16],
      ["fire", 6],
    ]);
    expect(result.totalOf("slashing")).toBe(16);
    expect(result.totalOf("fire")).toBe(6);
    expect(result.totalOf("cold")).toBe(0);
    expect(result.total).toBe(22);
  });

  it("sums negative and positive components of the same type before clamping", () => {
    const result = new DamageResult([
      { type: "slashing", tags: ["weapon"], roll: rollOf(-3) },
      { type: "slashing", tags: ["sneak-attack"], roll: rollOf(7) },
    ]);

    expect(result.components[0]?.roll.total).toBe(-3);
    expect(result.totalOf("slashing")).toBe(4);
    expect(result.total).toBe(4);
  });

  it("clamps a negative damage type subtotal to zero without reducing other types", () => {
    const result = new DamageResult([
      { type: "slashing", tags: ["weapon"], roll: rollOf(-3) },
      { type: "fire", tags: ["weapon"], roll: rollOf(5) },
    ]);

    expect(result.byType.has("slashing")).toBe(true);
    expect(result.totalOf("slashing")).toBe(0);
    expect(result.totalOf("fire")).toBe(5);
    expect(result.total).toBe(5);
  });

  it("supports custom damage types and custom damage tags", () => {
    const hellfire = damageType("Hellfire");
    const cursed = damageTag("Cursed");
    const result = new DamageResult([
      { type: hellfire, tags: [cursed], roll: rollOf(9) },
    ]);

    expect(result.totalOf(hellfire)).toBe(9);
    expect(result.components[0]?.tags).toEqual([cursed]);
  });

  it("deduplicates tags in insertion order", () => {
    const result = new DamageResult([
      {
        type: "slashing",
        tags: ["magical", "weapon", "magical", "silvered", "weapon"],
        roll: rollOf(5),
      },
    ]);

    expect(result.components[0]?.tags).toEqual(["magical", "weapon", "silvered"]);
  });

  it("defensively copies and freezes components and tags", () => {
    const rawTags = ["weapon" as const];
    const rawComponents: DamageComponentResult[] = [
      { type: "slashing", tags: rawTags, roll: rollOf(7) },
    ];

    const result = new DamageResult(rawComponents);
    rawTags.push("weapon");
    rawComponents.push({ type: "fire", tags: [], roll: rollOf(9) });

    expect(result.components).toHaveLength(1);
    expect(result.components[0]?.tags).toEqual(["weapon"]);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.components)).toBe(true);
    expect(Object.isFrozen(result.components[0])).toBe(true);
    expect(Object.isFrozen(result.components[0]?.tags)).toBe(true);
  });

  it("returns a fresh Map from byType so external mutation cannot corrupt totals", () => {
    const result = new DamageResult([
      { type: "fire", tags: ["spell"], roll: rollOf(10) },
    ]);

    (result.byType as Map<string, number>).set("fire", 999);

    expect(result.totalOf("fire")).toBe(10);
    expect(result.total).toBe(10);
  });
});
