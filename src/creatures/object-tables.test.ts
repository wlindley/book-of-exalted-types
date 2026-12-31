import { describe, expect, it } from "vitest";
import { ZeroHpRule } from "../defenses/index.js";
import { D10, D4, D6, D8, dice } from "../dice/index.js";
import {
  ALL_OBJECT_MATERIALS,
  ALL_OBJECT_RESILIENCES,
  ObjectMaterial,
  ObjectResilience,
  Size,
  objectArmorClass,
  objectHitPointDice,
  objectHitPoints,
  type ObjectSize,
} from "./index.js";

describe("SRD Object Tables", () => {
  it("exposes all 12 SRD object materials as a frozen tuple", () => {
    expect(ALL_OBJECT_MATERIALS).toEqual([
      ObjectMaterial.CLOTH,
      ObjectMaterial.PAPER,
      ObjectMaterial.ROPE,
      ObjectMaterial.CRYSTAL,
      ObjectMaterial.GLASS,
      ObjectMaterial.ICE,
      ObjectMaterial.WOOD,
      ObjectMaterial.STONE,
      ObjectMaterial.IRON,
      ObjectMaterial.STEEL,
      ObjectMaterial.MITHRAL,
      ObjectMaterial.ADAMANTINE,
    ]);
    expect(Object.isFrozen(ALL_OBJECT_MATERIALS)).toBe(true);
  });

  it("exposes both object resilience tiers as a frozen tuple", () => {
    expect(ALL_OBJECT_RESILIENCES).toEqual([
      ObjectResilience.FRAGILE,
      ObjectResilience.RESILIENT,
    ]);
    expect(Object.isFrozen(ALL_OBJECT_RESILIENCES)).toBe(true);
  });

  it.each([
    [ObjectMaterial.CLOTH, 11],
    [ObjectMaterial.PAPER, 11],
    [ObjectMaterial.ROPE, 11],
    [ObjectMaterial.CRYSTAL, 13],
    [ObjectMaterial.GLASS, 13],
    [ObjectMaterial.ICE, 13],
    [ObjectMaterial.WOOD, 15],
    [ObjectMaterial.STONE, 17],
    [ObjectMaterial.IRON, 19],
    [ObjectMaterial.STEEL, 19],
    [ObjectMaterial.MITHRAL, 21],
    [ObjectMaterial.ADAMANTINE, 23],
  ])("returns SRD suggested armor class for %s", (material, expectedAc) => {
    expect(objectArmorClass(material)).toBe(expectedAc);
  });

  it.each<[ObjectSize, ObjectResilience, number]>([
    [Size.TINY, ObjectResilience.FRAGILE, 2],
    [Size.TINY, ObjectResilience.RESILIENT, 5],
    [Size.SMALL, ObjectResilience.FRAGILE, 3],
    [Size.SMALL, ObjectResilience.RESILIENT, 10],
    [Size.MEDIUM, ObjectResilience.FRAGILE, 4],
    [Size.MEDIUM, ObjectResilience.RESILIENT, 18],
    [Size.LARGE, ObjectResilience.FRAGILE, 5],
    [Size.LARGE, ObjectResilience.RESILIENT, 27],
  ])("derives SRD average HitPoints with INSTANT_DEATH for %s %s objects", (size, resilience, expectedHp) => {
    const hp = objectHitPoints(size, resilience);
    expect(hp.max).toBe(expectedHp);
    expect(hp.current).toBe(expectedHp);
    expect(hp.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
  });

  it.each([
    [Size.TINY, ObjectResilience.FRAGILE, dice(1, D4)],
    [Size.TINY, ObjectResilience.RESILIENT, dice(2, D4)],
    [Size.SMALL, ObjectResilience.FRAGILE, dice(1, D6)],
    [Size.SMALL, ObjectResilience.RESILIENT, dice(3, D6)],
    [Size.MEDIUM, ObjectResilience.FRAGILE, dice(1, D8)],
    [Size.MEDIUM, ObjectResilience.RESILIENT, dice(4, D8)],
    [Size.LARGE, ObjectResilience.FRAGILE, dice(1, D10)],
    [Size.LARGE, ObjectResilience.RESILIENT, dice(5, D10)],
  ] as const)("derives SRD Hit Point dice pool for %s %s objects", (size, resilience, expectedPool) => {
    expect(objectHitPointDice(size, resilience)).toEqual(expectedPool);
  });
});
