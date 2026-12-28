import { describe, expect, it } from "vitest";
import { D4, D6, D8, RollResult, dice } from "../dice/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import { DamageResult, damage, damageTag, damageType, type DamageTag, type DamageType } from "./index.js";

describe("DamageResult", () => {
  it("returns zero totals and empty collections for an empty damage roll", () => {
    const result = damage().roll(sequenceRng([]));

    expect(result.components).toEqual([]);
    expect(result.reductions).toEqual([]);
    expect(result.byType.size).toBe(0);
    expect(result.totalOf("fire")).toBe(0);
    expect(result.reductionTotal).toBe(0);
    expect(result.total).toBe(0);
  });

  it("sums components by damage type while keeping components distinct", () => {
    const result = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] })
      .plus(dice(2, D6), "slashing", { tags: ["sneak attack"] })
      .plus(dice(1, D6), "fire", { tags: ["weapon", "magical"] })
      .roll(sequenceRng([5, 3, 4, 6]));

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
    const result = damage(dice(1, D4).minus(4), "slashing", { tags: ["weapon"] })
      .plus(dice(2, D6), "slashing", { tags: ["sneak attack"] })
      .roll(sequenceRng([1, 3, 4]));

    expect(result.components[0]?.roll.total).toBe(-3);
    expect(result.components[1]?.roll.total).toBe(7);
    expect(result.totalOf("slashing")).toBe(4);
    expect(result.total).toBe(4);
  });

  it("clamps a negative damage type subtotal to zero without clamping components or reducing other types", () => {
    const result = damage(dice(1, D4).minus(6), "slashing", { tags: ["weapon"] })
      .plus(dice(1, D4), "slashing", { tags: ["sneak attack"] })
      .plus(dice(1, D6), "fire", { tags: ["weapon"] })
      .roll(sequenceRng([1, 2, 5]));

    expect(result.components[0]?.roll.total).toBe(-5);
    expect(result.components[1]?.roll.total).toBe(2);
    expect(result.byType.has("slashing")).toBe(true);
    expect(result.totalOf("slashing")).toBe(0);
    expect(result.totalOf("fire")).toBe(5);
    expect(result.total).toBe(5);
  });

  it("supports custom damage types and custom damage tags", () => {
    const hellfire = damageType("Hellfire");
    const cursed = damageTag("Cursed");
    const result = damage(dice(1, D8).plus(2), hellfire, { tags: [cursed] })
      .roll(sequenceRng([7]));

    expect(result.totalOf(hellfire)).toBe(9);
    expect(result.components[0]?.tags).toEqual([cursed]);
  });

  it("deduplicates tags in insertion order", () => {
    const result = damage(dice(1, D6), "slashing", {
      tags: ["magical", "weapon", "magical", "silvered", "weapon"],
    }).roll(sequenceRng([5]));

    expect(result.components[0]?.tags).toEqual(["magical", "weapon", "silvered"]);
  });

  it("returns a deeply frozen DamageResult instance", () => {
    const result = damage(dice(1, D8), "slashing", { tags: ["weapon"] })
      .minus(2)
      .roll(sequenceRng([7]));

    expect(result).toBeInstanceOf(DamageResult);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.components)).toBe(true);
    expect(Object.isFrozen(result.components[0])).toBe(true);
    expect(Object.isFrozen(result.components[0]?.tags)).toBe(true);
    expect(Object.isFrozen(result.reductions)).toBe(true);
    expect(Object.isFrozen(result.reductions[0])).toBe(true);
  });

  it("returns a fresh Map from byType so external mutation cannot corrupt totals", () => {
    const result = damage(dice(2, D6), "fire", { tags: ["spell"] })
      .roll(sequenceRng([4, 6]));

    (result.byType as Map<string, number>).set("fire", 999);

    expect(result.totalOf("fire")).toBe(10);
    expect(result.total).toBe(10);
  });

  it("applies combined roll-level reductions separately from per-type totals", () => {
    const result = damage(dice(1, D8), "slashing", { tags: ["weapon"] })
      .plus(dice(1, D6), "fire", { tags: ["weapon"] })
      .minus(dice(1, D4))
      .minus(2)
      .roll(sequenceRng([6, 5, 4]));

    expect(result.totalOf("slashing")).toBe(6);
    expect(result.totalOf("fire")).toBe(5);
    expect(result.reductionTotal).toBe(6);
    expect(result.total).toBe(5);
  });

  it("floors grand total at zero when reductions exceed component damage", () => {
    const result = damage(dice(1, D6), "piercing")
      .minus(10)
      .roll(sequenceRng([4]));

    expect(result.reductionTotal).toBe(10);
    expect(result.total).toBe(0);
  });

  it("floors combined negative roll-level reductions at zero", () => {
    const result = damage(dice(1, D8), "slashing")
      .minus(dice(1, D4).minus(5))
      .minus(2)
      .roll(sequenceRng([6, 1]));

    expect(result.reductions[0]?.roll.total).toBe(-4);
    expect(result.reductions[1]?.roll.total).toBe(2);
    expect(result.reductionTotal).toBe(0);
    expect(result.total).toBe(6);
  });

  it("lets a negative reduction roll offset another reduction before flooring", () => {
    const result = damage(dice(1, D8), "slashing")
      .minus(dice(1, D4).minus(3))
      .minus(5)
      .roll(sequenceRng([6, 1]));

    expect(result.reductions[0]?.roll.total).toBe(-2);
    expect(result.reductions[1]?.roll.total).toBe(5);
    expect(result.reductionTotal).toBe(3);
    expect(result.total).toBe(3);
  });

  it("filters components by tag and drops roll-level reductions", () => {
    const result = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] })
      .plus(dice(2, D6), "slashing", { tags: ["sneak attack"] })
      .plus(dice(1, D6), "fire", { tags: ["weapon", "magical"] })
      .minus(3)
      .roll(sequenceRng([5, 3, 4, 4]));

    const weaponOnly = result.filter("weapon");

    expect(result.totalOf("slashing")).toBe(16);
    expect(result.total).toBe(17);
    expect(weaponOnly.components).toHaveLength(2);
    expect(weaponOnly.reductions).toEqual([]);
    expect(weaponOnly.totalOf("slashing")).toBe(9);
    expect(weaponOnly.totalOf("fire")).toBe(4);
    expect(weaponOnly.total).toBe(13);
  });

  it("clamps per-type totals across only the filtered component subset", () => {
    const result = damage(dice(1, D4).minus(5), "slashing", { tags: ["weapon"] })
      .plus(dice(2, D6), "slashing", { tags: ["sneak attack"] })
      .roll(sequenceRng([1, 4, 5]));

    const weaponOnly = result.filter("weapon");

    expect(result.totalOf("slashing")).toBe(5);
    expect(weaponOnly.totalOf("slashing")).toBe(0);
    expect(weaponOnly.total).toBe(0);
  });

  it("filters components by predicate and supports chaining", () => {
    const result = damage(dice(1, D8), "fire", { tags: ["weapon"] })
      .plus(dice(1, D6), "fire", { tags: ["weapon", "magical"] })
      .plus(dice(1, D6), "fire", { tags: ["spell", "magical"] })
      .roll(sequenceRng([8, 5, 6]));

    const filtered = result
      .filter("weapon")
      .filter((component) => component.tags.includes("magical"));

    expect(result.totalOf("fire")).toBe(19);
    expect(filtered.components).toHaveLength(1);
    expect(filtered.totalOf("fire")).toBe(5);
    expect(filtered.total).toBe(5);
  });

  it("returns the same instance when all components match and there are no reductions", () => {
    const result = damage(dice(1, D8), "slashing", { tags: ["weapon"] })
      .roll(sequenceRng([8]));

    expect(result.filter("weapon")).toBe(result);
  });

  it("drops reductions even when all components match the filter", () => {
    const result = damage(dice(1, D8), "slashing", { tags: ["weapon"] })
      .minus(3)
      .roll(sequenceRng([8]));

    const filtered = result.filter("weapon");

    expect(filtered).not.toBe(result);
    expect(filtered.reductions).toEqual([]);
    expect(filtered.total).toBe(8);
  });

  it("returns an empty result when no components match the filter", () => {
    const result = damage(dice(1, D8), "slashing", { tags: ["weapon"] })
      .roll(sequenceRng([8]));

    const empty = result.filter("spell");

    expect(empty.components).toEqual([]);
    expect(empty.total).toBe(0);
  });

  it("serializes components and reductions cleanly to JSON", () => {
    const result = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] })
      .minus(2)
      .roll(sequenceRng([5]));

    expect(JSON.parse(JSON.stringify(result))).toEqual({
      components: [
        {
          type: "slashing",
          tags: ["weapon"],
          roll: { groups: [{ die: { sides: 8 }, rolls: [5], sign: 1 }], modifiers: [4] },
        },
      ],
      reductions: [{ roll: { groups: [], modifiers: [2] } }],
    });
  });

  it("defaults components and reductions to empty arrays when constructed with no arguments", () => {
    const empty = new DamageResult();

    expect(empty.components).toEqual([]);
    expect(empty.reductions).toEqual([]);
    expect(empty.total).toBe(0);
  });

  it("normalizes damage type and deduplicates normalized tags on direct DamageResult construction", () => {
    const result = new DamageResult([
      {
        type: "  Fire  " as DamageType,
        tags: ["  Weapon  " as DamageTag, "weapon", "Sneak   Attack" as DamageTag],
        roll: new RollResult([{ die: D6, rolls: [4], sign: 1 }]),
      },
    ]);

    expect(result.components[0]?.type).toBe("fire");
    expect(result.components[0]?.tags).toEqual(["weapon", "sneak attack"]);
    expect(result.totalOf("fire")).toBe(4);
  });

  it.each([null, "not-an-array", new Set()])(
    "rejects non-array components %j on direct DamageResult construction",
    (badComponents) => {
      expect(() => new DamageResult(badComponents as never)).toThrow(TypeError);
    },
  );

  it("rejects sparse components array on direct DamageResult construction", () => {
    expect(() => new DamageResult(new Array(1))).toThrow(TypeError);
  });

  it.each([null, 42, []])(
    "rejects non-object component %j on direct DamageResult construction",
    (badComponent) => {
      expect(() => new DamageResult([badComponent as never])).toThrow(TypeError);
    },
  );

  it("rejects non-RollResult component roll on direct DamageResult construction", () => {
    expect(
      () => new DamageResult([{ type: "fire", tags: [], roll: {} as never }]),
    ).toThrow(TypeError);
  });

  it("rejects blank component type on direct DamageResult construction", () => {
    expect(
      () => new DamageResult([{ type: "   " as DamageType, tags: [], roll: new RollResult() }]),
    ).toThrow(RangeError);
  });

  it.each([null, "weapon", new Set(["weapon"])])(
    "rejects non-array tags %j on direct DamageResult construction",
    (badTags) => {
      expect(
        () => new DamageResult([{ type: "fire", tags: badTags as never, roll: new RollResult() }]),
      ).toThrow(TypeError);
    },
  );

  it("rejects sparse tags array on direct DamageResult construction", () => {
    expect(
      () => new DamageResult([{ type: "fire", tags: new Array(1), roll: new RollResult() }]),
    ).toThrow(TypeError);
  });

  it.each([null, "not-an-array", new Set()])(
    "rejects non-array reductions %j on direct DamageResult construction",
    (badReductions) => {
      expect(() => new DamageResult([], badReductions as never)).toThrow(TypeError);
    },
  );

  it("rejects sparse reductions array on direct DamageResult construction", () => {
    expect(() => new DamageResult([], new Array(1))).toThrow(TypeError);
  });

  it.each([null, 42, []])(
    "rejects non-object reduction %j on direct DamageResult construction",
    (badReduction) => {
      expect(() => new DamageResult([], [badReduction as never])).toThrow(TypeError);
    },
  );

  it("rejects non-RollResult reduction roll on direct DamageResult construction", () => {
    expect(() => new DamageResult([], [{ roll: {} as never }])).toThrow(TypeError);
  });
});
