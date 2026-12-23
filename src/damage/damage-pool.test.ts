import { describe, expect, it } from "vitest";
import { D4, D6, D8, dice, type RandomGenerator } from "../dice/index.js";
import {
  DamagePool,
  damage,
  damageTag,
  damageType,
  type DamageTag,
} from "./index.js";

function sequenceRng(values: readonly number[]): RandomGenerator {
  let index = 0;
  return {
    nextInt() {
      const value = values[index];
      if (value === undefined) {
        throw new Error("Unexpected extra RNG call");
      }
      index += 1;
      return value;
    },
  };
}

describe("DamagePool and damage()", () => {
  it("returns a frozen DamagePool instance", () => {
    const pool = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] });

    expect(pool).toBeInstanceOf(DamagePool);
    expect(Object.isFrozen(pool)).toBe(true);
    expect(Object.isFrozen(pool.components)).toBe(true);
    expect(Object.isFrozen(pool.components[0])).toBe(true);
    expect(Object.isFrozen(pool.components[0]?.tags)).toBe(true);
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
    const result = damage(dice(1, D6).plus(2), hellfire, { tags: [cursed, cursed] })
      .roll(sequenceRng([4]));

    expect(result.totalOf(hellfire)).toBe(6);
    expect(result.components[0]?.tags).toEqual([cursed]);
  });

  it("defensively copies tag arrays and leaves original pools unchanged", () => {
    const rawTags: DamageTag[] = ["weapon"];
    const base = damage(dice(1, D8), "slashing", { tags: rawTags });
    rawTags.push("magical");
    const boosted = base.plus(dice(1, D6), "fire");

    expect(base.components[0]?.tags).toEqual(["weapon"]);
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
      .reduce(dice(1, D8).plus(2))
      .reduce(3);
    const result = pool.roll(sequenceRng([5, 6, 4]));

    expect(Object.isFrozen(pool.reductions)).toBe(true);
    expect(Object.isFrozen(pool.reductions[0])).toBe(true);
    expect(result.totalOf("fire")).toBe(11);
    expect(result.reductionTotal).toBe(9);
    expect(result.total).toBe(2);
  });

  it("combines reductions when merging two DamagePools", () => {
    const base = damage(dice(1, D8).plus(3), "slashing").reduce(2);
    const extraReduction = damage().reduce(dice(1, D4));
    const result = base.plus(extraReduction).roll(sequenceRng([5, 3]));

    expect(result.totalOf("slashing")).toBe(8);
    expect(result.reductionTotal).toBe(5);
    expect(result.total).toBe(3);
  });

  it("treats zero flat reduction as a no-op", () => {
    const base = damage(dice(1, D6), "fire");

    expect(base.reduce(0)).toBe(base);
    expect(base.reduce(-0)).toBe(base);
  });

  it("keeps empty DicePool reductions as zero-total entries", () => {
    const result = damage(dice(1, D6), "fire")
      .reduce(dice())
      .roll(sequenceRng([4]));

    expect(result.reductions).toHaveLength(1);
    expect(result.reductionTotal).toBe(0);
    expect(result.total).toBe(4);
  });

  it("throws RangeError when flat reduction is negative", () => {
    expect(() => damage(dice(1, D6), "fire").reduce(-1)).toThrow(RangeError);
  });

  it("throws RangeError when flat reduction is not a safe integer", () => {
    expect(() => damage(dice(1, D6), "fire").reduce(1.5)).toThrow(RangeError);
    expect(() => damage(dice(1, D6), "fire").reduce(Number.NaN)).toThrow(RangeError);
    expect(() =>
      damage(dice(1, D6), "fire").reduce(Number.MAX_SAFE_INTEGER + 1),
    ).toThrow(RangeError);
  });

  it("doubles positive dice across all components without doubling modifiers or reductions", () => {
    const result = damage(dice(1, D8).plus(4), "slashing", { tags: ["weapon"] })
      .plus(dice(1, D6), "fire", { tags: ["magical"] })
      .reduce(dice(1, D4))
      .doubleDice()
      .roll(sequenceRng([5, 7, 3, 4, 2]));

    expect(result.totalOf("slashing")).toBe(16);
    expect(result.totalOf("fire")).toBe(7);
    expect(result.reductionTotal).toBe(2);
    expect(result.total).toBe(21);
  });

  it("doubles only components matching a DamageTag filter", () => {
    const result = damage(dice(1, D8).plus(3), "slashing", { tags: ["weapon"] })
      .plus(dice(2, D6), "slashing", { tags: ["sneak-attack"] })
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

  it("returns the same instance when no component dice change on doubleDice()", () => {
    const flatOnly = damage(dice().plus(5), "piercing", { tags: ["weapon"] });
    const withDice = damage(dice(1, D8), "slashing", { tags: ["weapon"] });

    expect(damage().doubleDice()).toBeInstanceOf(DamagePool);
    expect(flatOnly.doubleDice()).toBe(flatOnly);
    expect(withDice.doubleDice("spell")).toBe(withDice);
  });
});
