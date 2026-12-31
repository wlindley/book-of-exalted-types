import { ZeroHpRule, hitPoints, type HitPoints } from "../defenses/index.js";
import { D10, D4, D6, D8, dice, type DicePool, type Die } from "../dice/index.js";
import { Size } from "./size.js";

export enum ObjectMaterial {
  CLOTH = "cloth",
  PAPER = "paper",
  ROPE = "rope",
  CRYSTAL = "crystal",
  GLASS = "glass",
  ICE = "ice",
  WOOD = "wood",
  STONE = "stone",
  IRON = "iron",
  STEEL = "steel",
  MITHRAL = "mithral",
  ADAMANTINE = "adamantine",
}

export const ALL_OBJECT_MATERIALS = Object.freeze([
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
] as const);

export enum ObjectResilience {
  FRAGILE = "fragile",
  RESILIENT = "resilient",
}

export const ALL_OBJECT_RESILIENCES = Object.freeze([
  ObjectResilience.FRAGILE,
  ObjectResilience.RESILIENT,
] as const);

export type ObjectSize = Size.TINY | Size.SMALL | Size.MEDIUM | Size.LARGE;

const MATERIAL_AC: Readonly<Record<ObjectMaterial, number>> = {
  [ObjectMaterial.CLOTH]: 11,
  [ObjectMaterial.PAPER]: 11,
  [ObjectMaterial.ROPE]: 11,
  [ObjectMaterial.CRYSTAL]: 13,
  [ObjectMaterial.GLASS]: 13,
  [ObjectMaterial.ICE]: 13,
  [ObjectMaterial.WOOD]: 15,
  [ObjectMaterial.STONE]: 17,
  [ObjectMaterial.IRON]: 19,
  [ObjectMaterial.STEEL]: 19,
  [ObjectMaterial.MITHRAL]: 21,
  [ObjectMaterial.ADAMANTINE]: 23,
};

interface ObjectHpSpec {
  readonly average: number;
  readonly count: number;
  readonly die: Die;
}

const OBJECT_HP: Readonly<Record<ObjectSize, Readonly<Record<ObjectResilience, ObjectHpSpec>>>> = {
  [Size.TINY]: {
    [ObjectResilience.FRAGILE]: { average: 2, count: 1, die: D4 },
    [ObjectResilience.RESILIENT]: { average: 5, count: 2, die: D4 },
  },
  [Size.SMALL]: {
    [ObjectResilience.FRAGILE]: { average: 3, count: 1, die: D6 },
    [ObjectResilience.RESILIENT]: { average: 10, count: 3, die: D6 },
  },
  [Size.MEDIUM]: {
    [ObjectResilience.FRAGILE]: { average: 4, count: 1, die: D8 },
    [ObjectResilience.RESILIENT]: { average: 18, count: 4, die: D8 },
  },
  [Size.LARGE]: {
    [ObjectResilience.FRAGILE]: { average: 5, count: 1, die: D10 },
    [ObjectResilience.RESILIENT]: { average: 27, count: 5, die: D10 },
  },
};

export function objectArmorClass(material: ObjectMaterial): number {
  return MATERIAL_AC[material];
}

export function objectHitPoints(size: ObjectSize, resilience: ObjectResilience): HitPoints {
  return hitPoints(OBJECT_HP[size][resilience].average, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
}

export function objectHitPointDice(size: ObjectSize, resilience: ObjectResilience): DicePool {
  const spec = OBJECT_HP[size][resilience];
  return dice(spec.count, spec.die);
}
