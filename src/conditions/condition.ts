import { normalizeName } from "../internal/normalize.js";

export const Condition = Object.freeze({
  BLINDED: "blinded",
  CHARMED: "charmed",
  DEAFENED: "deafened",
  EXHAUSTION: "exhaustion",
  FRIGHTENED: "frightened",
  GRAPPLED: "grappled",
  INCAPACITATED: "incapacitated",
  INVISIBLE: "invisible",
  PARALYZED: "paralyzed",
  PETRIFIED: "petrified",
  POISONED: "poisoned",
  PRONE: "prone",
  RESTRAINED: "restrained",
  STUNNED: "stunned",
  UNCONSCIOUS: "unconscious",
} as const);

export const STANDARD_CONDITIONS = Object.freeze([
  Condition.BLINDED, Condition.CHARMED, Condition.DEAFENED, Condition.EXHAUSTION, Condition.FRIGHTENED,
  Condition.GRAPPLED, Condition.INCAPACITATED, Condition.INVISIBLE, Condition.PARALYZED, Condition.PETRIFIED,
  Condition.POISONED, Condition.PRONE, Condition.RESTRAINED, Condition.STUNNED, Condition.UNCONSCIOUS,
] as const);

export type StandardCondition = (typeof STANDARD_CONDITIONS)[number];

declare const conditionBrand: unique symbol;

export type CustomCondition = string & {
  readonly [conditionBrand]: "Condition";
};

export type Condition = StandardCondition | CustomCondition;

export type NonExhaustionCondition = Exclude<Condition, typeof Condition.EXHAUSTION>;

const STANDARD_CONDITION_SET: ReadonlySet<string> = new Set(STANDARD_CONDITIONS);

export function condition(name: string): Condition {
  return normalizeName(name, "Condition") as Condition;
}

export function isStandardCondition(value: Condition): value is StandardCondition {
  return STANDARD_CONDITION_SET.has(value);
}
