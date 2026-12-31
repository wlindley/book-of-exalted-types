import { normalizeName } from "../internal/normalize.js";

export const Sense = Object.freeze({
  BLINDSIGHT: "blindsight",
  DARKVISION: "darkvision",
  TREMORSENSE: "tremorsense",
  TRUESIGHT: "truesight",
} as const);

export const STANDARD_SENSES = Object.freeze([
  Sense.BLINDSIGHT,
  Sense.DARKVISION,
  Sense.TREMORSENSE,
  Sense.TRUESIGHT,
] as const);

export type StandardSense = (typeof STANDARD_SENSES)[number];

declare const senseBrand: unique symbol;

export type CustomSense = string & {
  readonly [senseBrand]: "Sense";
};

export type Sense = StandardSense | CustomSense;

const STANDARD_SENSE_SET: ReadonlySet<string> = new Set(STANDARD_SENSES);

export function sense(name: string): Sense {
  return normalizeName(name, "Sense") as Sense;
}

export function isStandardSense(value: Sense): value is StandardSense {
  return STANDARD_SENSE_SET.has(value);
}
