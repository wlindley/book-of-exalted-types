import { describe, expect, it } from "vitest";
import { D4, D6, D8, dice } from "../dice/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  DamagePool,
  damage,
  damageTag,
  damageType,
  type DamageTag,
  type DamageType,
} from "./index.js";

describe("DamagePool and damage()", () => {
  it("returns a deeply frozen DamagePool instance", () => {
    const pool = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] }).minus(2);

    expect(pool).toBeInstanceOf(DamagePool);
    expect(Object.isFrozen(pool)).toBe(true);
    expect(Object.isFrozen(pool.components)).toBe(true);
    expect(Object.isFrozen(pool.components[0])).toBe(true);
    expect(Object.isFrozen(pool.components[0]?.tags)).toBe(true);
    expect(Object.isFrozen(pool.reductions)).toBe(true);
    expect(Object.isFrozen(pool.reductions[0])).toBe(true);
  });

  it("rolls an empty damage pool to zero", () => {
    const result = damage().roll(sequenceRng([]));

    expect(result.components).toEqual([]);
    expect(result.reductions).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("rolls multi-type damage with separate modifiers and tags in order", () => {
    const result = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] })
      .plus(dice(2, D6), "fire", { tags: ["weapon", "magical"] })
      .plus(dice(1, D4).minus(1), "poison")
      .roll(sequenceRng([6, 3, 5, 2]));

    expect(result.components).toHaveLength(3);
    expect(result.totalOf("slashing")).toBe(10);
    expect(result.totalOf("fire")).toBe(8);
    expect(result.totalOf("poison")).toBe(1);
    expect(result.total).toBe(19);
  });

  it("combines two DamagePools preserving component order", () => {
    const weapon = damage(dice(1, D8).plus(3), "slashing", { tags: ["weapon"] });
    const rider = damage(dice(2, D6), "fire", { tags: ["magical"] });
    const combined = weapon.plus(rider);
    const result = combined.roll(sequenceRng([5, 4, 3]));

    expect(combined.components).toHaveLength(2);
    expect(result.totalOf("slashing")).toBe(8);
    expect(result.totalOf("fire")).toBe(7);
    expect(result.total).toBe(15);
  });

  it("treats merging an empty DamagePool as a no-op", () => {
    const base = damage(dice(1, D6), "fire");
    expect(base.plus(damage())).toBe(base);
  });

  it("supports custom damage types and tags", () => {
    const hellfire = damageType("Hellfire");
    const cursed = damageTag("Cursed");
    const result = damage(dice(1, D6).plus(2), hellfire, { tags: [cursed] })
      .roll(sequenceRng([4]));

    expect(result.totalOf(hellfire)).toBe(6);
    expect(result.components[0]?.tags).toEqual([cursed]);
  });

  it("deduplicates component tags in insertion order", () => {
    const cursed = damageTag("Cursed");
    const pool = damage(dice(1, D6), "fire", { tags: [cursed, "weapon", cursed] });

    expect(pool.components[0]?.tags).toEqual([cursed, "weapon"]);
  });

  it("defensively copies tag arrays passed to damage()", () => {
    const rawTags: DamageTag[] = ["weapon"];
    const base = damage(dice(1, D8), "slashing", { tags: rawTags });
    rawTags.push("magical");

    expect(base.components[0]?.tags).toEqual(["weapon"]);
  });

  it("leaves original pools unchanged when adding components", () => {
    const base = damage(dice(1, D8), "slashing", { tags: ["weapon"] });
    const boosted = base.plus(dice(1, D6), "fire");

    expect(base.components).toHaveLength(1);
    expect(boosted.components).toHaveLength(2);
  });

  it("keeps empty DicePool components as zero-total entries", () => {
    const result = damage(dice(), "fire").roll(sequenceRng([]));

    expect(result.components).toHaveLength(1);
    expect(result.byType.get("fire")).toBe(0);
    expect(result.total).toBe(0);
  });

  it("uses the default RNG when roll() is called without arguments", () => {
    const result = damage(dice(1, D6), "fire").roll();

    expect(result.total).toBeGreaterThanOrEqual(1);
    expect(result.total).toBeLessThanOrEqual(6);
  });

  it("applies flat and DicePool roll-level reductions in order", () => {
    const pool = damage(dice(2, D6), "fire")
      .minus(dice(1, D8).plus(2))
      .minus(3);
    const result = pool.roll(sequenceRng([5, 6, 4]));

    expect(result.totalOf("fire")).toBe(11);
    expect(result.reductionTotal).toBe(9);
    expect(result.total).toBe(2);
  });

  it("combines reductions when merging two DamagePools", () => {
    const base = damage(dice(1, D8).plus(3), "slashing").minus(2);
    const extraReduction = damage().minus(dice(1, D4));
    const result = base.plus(extraReduction).roll(sequenceRng([5, 3]));

    expect(result.totalOf("slashing")).toBe(8);
    expect(result.reductionTotal).toBe(5);
    expect(result.total).toBe(3);
  });

  it("treats zero flat reduction as a no-op", () => {
    const base = damage(dice(1, D6), "fire");

    expect(base.minus(0)).toBe(base);
    expect(base.minus(-0)).toBe(base);
  });

  it("keeps empty DicePool reductions as zero-total entries", () => {
    const result = damage(dice(1, D6), "fire")
      .minus(dice())
      .roll(sequenceRng([4]));

    expect(result.reductions).toHaveLength(1);
    expect(result.reductionTotal).toBe(0);
    expect(result.total).toBe(4);
  });

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "throws RangeError when flat reduction %s is invalid",
    (badReduction) => {
      expect(() => damage(dice(1, D6), "fire").minus(badReduction)).toThrow(RangeError);
    },
  );

  it("doubles positive dice across all components without doubling modifiers or reductions", () => {
    const result = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] })
      .plus(dice(1, D6), "fire", { tags: ["magical"] })
      .minus(dice(1, D4))
      .doubleDice()
      .roll(sequenceRng([5, 7, 3, 4, 2]));

    expect(result.totalOf("slashing")).toBe(16);
    expect(result.totalOf("fire")).toBe(7);
    expect(result.reductionTotal).toBe(2);
    expect(result.total).toBe(21);
  });

  it("doubles only components matching a DamageTag filter", () => {
    const result = damage(dice(1, D8).plus(3), "slashing", { tags: ["weapon"] })
      .plus(dice(2, D6), "slashing", { tags: ["sneak attack"] })
      .doubleDice("weapon")
      .roll(sequenceRng([5, 6, 2, 4]));

    expect(result.components[0]?.roll.total).toBe(14);
    expect(result.components[1]?.roll.total).toBe(6);
    expect(result.totalOf("slashing")).toBe(20);
  });

  it("doubles only components matching a predicate filter", () => {
    const result = damage(dice(1, D8), "slashing", { tags: ["weapon"] })
      .plus(dice(1, D6), "fire", { tags: ["weapon", "magical"] })
      .doubleDice((c) => c.type === "fire" && c.tags.includes("magical"))
      .roll(sequenceRng([5, 3, 4]));

    expect(result.totalOf("slashing")).toBe(5);
    expect(result.totalOf("fire")).toBe(7);
  });

  it("does not mutate the original DamagePool when doubling", () => {
    const base = damage(dice(1, D8).plus(2), "slashing");
    const doubled = base.doubleDice();

    expect(base.roll(sequenceRng([5])).total).toBe(7);
    expect(doubled.roll(sequenceRng([5, 6])).total).toBe(13);
  });

  it("returns the same instance when doubling an empty DamagePool", () => {
    const empty = damage();

    expect(empty.doubleDice()).toBe(empty);
  });

  it("returns the same instance when doubling a flat-only DamagePool", () => {
    const flatOnly = damage(dice().plus(5), "piercing", { tags: ["weapon"] });

    expect(flatOnly.doubleDice()).toBe(flatOnly);
  });

  it("returns the same instance when no component matches the doubleDice() filter", () => {
    const withDice = damage(dice(1, D8), "slashing", { tags: ["weapon"] });

    expect(withDice.doubleDice("spell")).toBe(withDice);
  });

  it("serializes components and reductions cleanly to JSON", () => {
    const pool = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] }).minus(2);

    expect(JSON.parse(JSON.stringify(pool))).toEqual({
      components: [
        {
          pool: { groups: [{ count: 1, die: { sides: 8 }, sign: 1 }], modifiers: [4] },
          type: "slashing",
          tags: ["weapon"],
        },
      ],
      reductions: [{ pool: { groups: [], modifiers: [2] } }],
    });
  });

  it("normalizes damage type and deduplicates normalized tags on direct DamagePool construction", () => {
    const pool = new DamagePool([
      {
        pool: dice(1, D6),
        type: "  Fire  " as DamageType,
        tags: ["  Weapon  " as DamageTag, "weapon", "Sneak   Attack" as DamageTag],
      },
    ]);

    expect(pool.components[0]?.type).toBe("fire");
    expect(pool.components[0]?.tags).toEqual(["weapon", "sneak attack"]);
  });

  it.each([null, "not-an-array", new Set()])(
    "rejects non-array components %j on direct DamagePool construction",
    (badComponents) => {
      expect(() => new DamagePool(badComponents as never)).toThrow(TypeError);
    },
  );

  it("rejects sparse components array on direct DamagePool construction", () => {
    expect(() => new DamagePool(new Array(1))).toThrow(TypeError);
  });

  it.each([null, 42, []])(
    "rejects non-object component %j on direct DamagePool construction",
    (badComponent) => {
      expect(() => new DamagePool([badComponent as never])).toThrow(TypeError);
    },
  );

  it("rejects non-DicePool component pool on direct DamagePool construction", () => {
    expect(
      () => new DamagePool([{ pool: {} as never, type: "fire", tags: [] }]),
    ).toThrow(TypeError);
  });

  it("rejects blank component type on direct DamagePool construction", () => {
    expect(
      () => new DamagePool([{ pool: dice(1, D6), type: "   " as never, tags: [] }]),
    ).toThrow(RangeError);
  });

  it.each([null, "weapon", new Set(["weapon"])])(
    "rejects non-array tags %j on direct DamagePool construction",
    (badTags) => {
      expect(
        () => new DamagePool([{ pool: dice(1, D6), type: "fire", tags: badTags as never }]),
      ).toThrow(TypeError);
    },
  );

  it("rejects sparse tags array on direct DamagePool construction", () => {
    expect(
      () => new DamagePool([{ pool: dice(1, D6), type: "fire", tags: new Array(1) }]),
    ).toThrow(TypeError);
  });

  it.each([null, "not-an-array", new Set()])(
    "rejects non-array reductions %j on direct DamagePool construction",
    (badReductions) => {
      expect(() => new DamagePool([], badReductions as never)).toThrow(TypeError);
    },
  );

  it("rejects sparse reductions array on direct DamagePool construction", () => {
    expect(() => new DamagePool([], new Array(1))).toThrow(TypeError);
  });

  it.each([null, 42, []])(
    "rejects non-object reduction %j on direct DamagePool construction",
    (badReduction) => {
      expect(() => new DamagePool([], [badReduction as never])).toThrow(TypeError);
    },
  );

  it("rejects non-DicePool reduction pool on direct DamagePool construction", () => {
    expect(() => new DamagePool([], [{ pool: {} as never }])).toThrow(TypeError);
  });

  it("rejects non-DicePool in plus()", () => {
    expect(() => damage().plus({} as never, "fire")).toThrow(TypeError);
  });

  it("defaults omitted tags to an empty array when an empty options object is provided", () => {
    const pool = damage(dice(1, D6), "fire", {});

    expect(pool.components[0]?.tags).toEqual([]);
  });

  it("rejects null options in plus()", () => {
    expect(() => damage().plus(dice(1, D6), "fire", null as never)).toThrow(TypeError);
  });

  it("rejects null tags in plus() options", () => {
    expect(() => damage().plus(dice(1, D6), "fire", { tags: null as never })).toThrow(TypeError);
  });

  it("rejects non-DicePool non-number reduction in minus()", () => {
    expect(() => damage().minus({} as never)).toThrow(TypeError);
  });

  it("rejects partial damage() call missing type", () => {
    expect(() => (damage as (pool?: unknown, type?: unknown) => DamagePool)(dice(1, D6))).toThrow(
      TypeError,
    );
  });

  it("rejects partial damage() call missing pool", () => {
    expect(() =>
      (damage as (pool?: unknown, type?: unknown) => DamagePool)(undefined, "fire"),
    ).toThrow(TypeError);
  });
});
