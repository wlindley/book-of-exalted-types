import { ALL_ABILITIES, Ability } from "../abilities/index.js";
import { normalizeName } from "../internal/normalize.js";
import { assertOneOf } from "../internal/validation.js";

export const Skill = Object.freeze({
  ACROBATICS: "acrobatics",
  ANIMAL_HANDLING: "animal handling",
  ARCANA: "arcana",
  ATHLETICS: "athletics",
  DECEPTION: "deception",
  HISTORY: "history",
  INSIGHT: "insight",
  INTIMIDATION: "intimidation",
  INVESTIGATION: "investigation",
  MEDICINE: "medicine",
  NATURE: "nature",
  PERCEPTION: "perception",
  PERFORMANCE: "performance",
  PERSUASION: "persuasion",
  RELIGION: "religion",
  SLEIGHT_OF_HAND: "sleight of hand",
  STEALTH: "stealth",
  SURVIVAL: "survival",
} as const);

export type StandardSkill = (typeof Skill)[keyof typeof Skill];

declare const skillBrand: unique symbol;

export type CustomSkill = string & { readonly [skillBrand]: "Skill" };

export type Skill = StandardSkill | CustomSkill;

export const STANDARD_SKILLS = Object.freeze([
  Skill.ACROBATICS,
  Skill.ANIMAL_HANDLING,
  Skill.ARCANA,
  Skill.ATHLETICS,
  Skill.DECEPTION,
  Skill.HISTORY,
  Skill.INSIGHT,
  Skill.INTIMIDATION,
  Skill.INVESTIGATION,
  Skill.MEDICINE,
  Skill.NATURE,
  Skill.PERCEPTION,
  Skill.PERFORMANCE,
  Skill.PERSUASION,
  Skill.RELIGION,
  Skill.SLEIGHT_OF_HAND,
  Skill.STEALTH,
  Skill.SURVIVAL,
] as const);

const STANDARD_SKILL_ABILITIES: Readonly<Record<StandardSkill, Ability>> = Object.freeze({
  [Skill.ATHLETICS]: Ability.STR,
  [Skill.ACROBATICS]: Ability.DEX, [Skill.SLEIGHT_OF_HAND]: Ability.DEX, [Skill.STEALTH]: Ability.DEX,
  [Skill.ARCANA]: Ability.INT, [Skill.HISTORY]: Ability.INT, [Skill.INVESTIGATION]: Ability.INT,
  [Skill.NATURE]: Ability.INT, [Skill.RELIGION]: Ability.INT,
  [Skill.ANIMAL_HANDLING]: Ability.WIS, [Skill.INSIGHT]: Ability.WIS, [Skill.MEDICINE]: Ability.WIS,
  [Skill.PERCEPTION]: Ability.WIS, [Skill.SURVIVAL]: Ability.WIS,
  [Skill.DECEPTION]: Ability.CHA, [Skill.INTIMIDATION]: Ability.CHA,
  [Skill.PERFORMANCE]: Ability.CHA, [Skill.PERSUASION]: Ability.CHA,
});

const STANDARD_SKILL_SET: ReadonlySet<string> = new Set(STANDARD_SKILLS);
const ABILITY_SET: ReadonlySet<string> = new Set(ALL_ABILITIES);

export function assertAbility(value: Ability): void {
  assertOneOf(value, ABILITY_SET, "ability");
}

export function skill(name: string): Skill {
  return normalizeName(name, "Skill") as Skill;
}

export function isStandardSkill(value: Skill): value is StandardSkill {
  return STANDARD_SKILL_SET.has(value);
}

export function defaultAbilityOf(value: StandardSkill): Ability {
  if (!STANDARD_SKILL_SET.has(value)) {
    throw new RangeError(`No default ability for custom skill: ${String(value)}`);
  }
  return STANDARD_SKILL_ABILITIES[value];
}
