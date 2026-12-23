import { describe, expect, it } from "vitest";
import { D4, D6, D8, RollResult } from "../dice/index.js";
import {
  DamageResult,
  damageTag,
  damageType,
  type DamageComponentResult,
  type DamageReductionResult,
} from "./index.js";

function rollOf(total: number): RollResult {
  return new RollResult([], total === 0 ? [] : [total]);
}

describe("DamageResult", () => {
  it("returns zero totals and empty collections for an empty result", () => {
    const result = new DamageResult([]);

    expect(result.components).toEqual([]);
    expect(result.reductions).toEqual([]);
    expect(result.byType.size).toBe(0);
    expect(result.totalOf("fire")).toBe(0);
    expect(result.reductionTotal).toBe(0);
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

  it("applies combined roll-level reductions separately from per-type totals", () => {
    const result = new DamageResult(
      [
        { type: "slashing", tags: ["weapon"], roll: rollOf(6) },
        { type: "fire", tags: ["weapon"], roll: rollOf(5) },
      ],
      [{ roll: new RollResult([{ die: D4, rolls: [4], sign: 1 }], []) }, { roll: rollOf(2) }],
    );

    expect(result.totalOf("slashing")).toBe(6);
    expect(result.totalOf("fire")).toBe(5);
    expect(result.reductionTotal).toBe(6);
    expect(result.total).toBe(5);
  });

  it("floors grand total at zero when reductions exceed component damage", () => {
    const result = new DamageResult(
      [{ type: "piercing", tags: [], roll: rollOf(4) }],
      [{ roll: rollOf(10) }],
    );

    expect(result.reductionTotal).toBe(10);
    expect(result.total).toBe(0);
  });

  it("floors only the combined reduction total at zero", () => {
    const negativeOnly = new DamageResult(
      [{ type: "slashing", tags: [], roll: rollOf(6) }],
      [{ roll: rollOf(-4) }, { roll: rollOf(2) }],
    );
    const netPositive = new DamageResult(
      [{ type: "slashing", tags: [], roll: rollOf(6) }],
      [{ roll: rollOf(-2) }, { roll: rollOf(5) }],
    );

    expect(negativeOnly.reductionTotal).toBe(0);
    expect(negativeOnly.total).toBe(6);
    expect(netPositive.reductionTotal).toBe(3);
    expect(netPositive.total).toBe(3);
  });

  it("defensively copies and freezes reductions", () => {
    const rawReductions: DamageReductionResult[] = [{ roll: rollOf(2) }];
    const result = new DamageResult(
      [{ type: "slashing", tags: [], roll: rollOf(7) }],
      rawReductions,
    );
    rawReductions.push({ roll: rollOf(5) });

    expect(result.reductions).toHaveLength(1);
    expect(result.total).toBe(5);
    expect(Object.isFrozen(result.reductions)).toBe(true);
    expect(Object.isFrozen(result.reductions[0])).toBe(true);
  });

  it("filters components by tag and drops roll-level reductions", () => {
    const result = new DamageResult(
      [
        { type: "slashing", tags: ["weapon"], roll: rollOf(9) },
        { type: "slashing", tags: ["sneak-attack"], roll: rollOf(7) },
        { type: "fire", tags: ["weapon", "magical"], roll: rollOf(4) },
      ],
      [{ roll: rollOf(3) }],
    );

    const weaponOnly = result.filter("weapon");

    expect(weaponOnly.components).toHaveLength(2);
    expect(weaponOnly.reductions).toEqual([]);
    expect(weaponOnly.totalOf("slashing")).toBe(9);
    expect(weaponOnly.totalOf("fire")).toBe(4);
    expect(weaponOnly.total).toBe(13);
  });

  it("filters components by predicate and supports chaining", () => {
    const result = new DamageResult([
      { type: "slashing", tags: ["weapon"], roll: rollOf(8) },
      { type: "fire", tags: ["weapon", "magical"], roll: rollOf(5) },
      { type: "radiant", tags: ["spell", "magical"], roll: rollOf(6) },
    ]);

    const filtered = result
      .filter("weapon")
      .filter((component) => component.tags.includes("magical"));

    expect(filtered.components).toHaveLength(1);
    expect(filtered.totalOf("fire")).toBe(5);
    expect(filtered.total).toBe(5);
  });

  it("returns the same instance when all components match and there are no reductions", () => {
    const result = new DamageResult([
      { type: "slashing", tags: ["weapon"], roll: rollOf(8) },
    ]);

    expect(result.filter("weapon")).toBe(result);
  });

  it("drops reductions even when all components match the filter", () => {
    const result = new DamageResult(
      [{ type: "slashing", tags: ["weapon"], roll: rollOf(8) }],
      [{ roll: rollOf(3) }],
    );

    const filtered = result.filter("weapon");

    expect(filtered).not.toBe(result);
    expect(filtered.reductions).toEqual([]);
    expect(filtered.total).toBe(8);
  });

  it("returns an empty result when no components match the filter", () => {
    const result = new DamageResult([
      { type: "slashing", tags: ["weapon"], roll: rollOf(8) },
    ]);

    const empty = result.filter("spell");

    expect(empty.components).toEqual([]);
    expect(empty.total).toBe(0);
  });
});
