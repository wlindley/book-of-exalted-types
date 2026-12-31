import { normalizeName } from "../internal/normalize.js";

export const CreatureType = Object.freeze({
  ABERRATION: "aberration",
  BEAST: "beast",
  CELESTIAL: "celestial",
  CONSTRUCT: "construct",
  DRAGON: "dragon",
  ELEMENTAL: "elemental",
  FEY: "fey",
  FIEND: "fiend",
  GIANT: "giant",
  HUMANOID: "humanoid",
  MONSTROSITY: "monstrosity",
  OOZE: "ooze",
  PLANT: "plant",
  UNDEAD: "undead",
} as const);

export const STANDARD_CREATURE_TYPES = Object.freeze([
  CreatureType.ABERRATION,
  CreatureType.BEAST,
  CreatureType.CELESTIAL,
  CreatureType.CONSTRUCT,
  CreatureType.DRAGON,
  CreatureType.ELEMENTAL,
  CreatureType.FEY,
  CreatureType.FIEND,
  CreatureType.GIANT,
  CreatureType.HUMANOID,
  CreatureType.MONSTROSITY,
  CreatureType.OOZE,
  CreatureType.PLANT,
  CreatureType.UNDEAD,
] as const);

export type StandardCreatureType = (typeof STANDARD_CREATURE_TYPES)[number];

declare const creatureTypeBrand: unique symbol;

export type CustomCreatureType = string & {
  readonly [creatureTypeBrand]: "CreatureType";
};

export type CreatureType = StandardCreatureType | CustomCreatureType;

const STANDARD_CREATURE_TYPE_SET: ReadonlySet<string> = new Set(STANDARD_CREATURE_TYPES);

export function creatureType(name: string): CreatureType {
  return normalizeName(name, "Creature type") as CreatureType;
}

export function isStandardCreatureType(value: CreatureType): value is StandardCreatureType {
  return STANDARD_CREATURE_TYPE_SET.has(value);
}
