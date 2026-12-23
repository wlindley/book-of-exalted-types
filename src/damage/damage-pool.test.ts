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
});
