import type { Ability, AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { d20Test, type D20Test } from "../d20-test/index.js";
import { assertSafeInteger } from "../internal/validation.js";
import {
  mergeAbilityCheckTags,
  normalizeAbilityCheckTags,
  type AbilityCheckTag,
} from "./ability-check-tag.js";
import { skill, type Skill } from "./skill-type.js";
import { HalfProficiencyScope, ProficiencyTier, type Skills } from "./skills.js";

export interface ToolProficiency {
  readonly source?: string;
}

function freezeToolProficiency(entry: ToolProficiency): ToolProficiency {
  return Object.freeze(entry.source !== undefined ? { source: entry.source } : {});
}

export class RawAbilityCheck {
  readonly kind = "ability" as const;
  readonly ability: Ability;
  readonly toolProficiency?: ToolProficiency;
  readonly tags: readonly AbilityCheckTag[];

  constructor(ability: Ability, toolProficiency?: ToolProficiency, tags?: readonly AbilityCheckTag[]) {
    this.ability = ability;
    if (toolProficiency !== undefined) this.toolProficiency = freezeToolProficiency(toolProficiency);
    this.tags = normalizeAbilityCheckTags(tags);
    Object.freeze(this);
  }

  withToolProficiency(source?: string): RawAbilityCheck {
    if (this.toolProficiency !== undefined && this.toolProficiency.source === source) return this;
    return new RawAbilityCheck(this.ability, source !== undefined ? { source } : {}, this.tags);
  }

  withTag(tag: AbilityCheckTag | readonly AbilityCheckTag[]): RawAbilityCheck {
    const next = mergeAbilityCheckTags(this.tags, tag);
    return next === this.tags ? this : new RawAbilityCheck(this.ability, this.toolProficiency, next);
  }
}

export class SkillCheck {
  readonly kind = "skill" as const;
  readonly skill: Skill;
  readonly ability?: Ability;
  readonly toolProficiency?: ToolProficiency;
  readonly tags: readonly AbilityCheckTag[];

  constructor(target: Skill, ability?: Ability, toolProficiency?: ToolProficiency, tags?: readonly AbilityCheckTag[]) {
    this.skill = skill(target);
    if (ability !== undefined) this.ability = ability;
    if (toolProficiency !== undefined) this.toolProficiency = freezeToolProficiency(toolProficiency);
    this.tags = normalizeAbilityCheckTags(tags);
    Object.freeze(this);
  }

  withToolProficiency(source?: string): SkillCheck {
    if (this.toolProficiency !== undefined && this.toolProficiency.source === source) return this;
    return new SkillCheck(this.skill, this.ability, source !== undefined ? { source } : {}, this.tags);
  }

  withTag(tag: AbilityCheckTag | readonly AbilityCheckTag[]): SkillCheck {
    const next = mergeAbilityCheckTags(this.tags, tag);
    return next === this.tags ? this : new SkillCheck(this.skill, this.ability, this.toolProficiency, next);
  }
}

export type AnySkillCheckCandidate = Skill | SkillCheck;

function normalizeSkillCandidate(
  entry: AnySkillCheckCandidate,
  ability: Ability | undefined,
): SkillCheck {
  if (typeof entry === "string") return new SkillCheck(entry, ability);
  return ability !== undefined && entry.ability !== ability
    ? new SkillCheck(entry.skill, ability, entry.toolProficiency, entry.tags)
    : entry;
}

export class AnySkillCheck {
  readonly kind = "any-skill" as const;
  readonly checks: readonly SkillCheck[];

  constructor(checks: readonly AnySkillCheckCandidate[], ability?: Ability) {
    if (checks.length === 0) {
      throw new RangeError("checks must contain at least one skill check");
    }
    this.checks = Object.freeze(checks.map((entry) => normalizeSkillCandidate(entry, ability)));
    Object.freeze(this);
  }

  withToolProficiency(source?: string): AnySkillCheck {
    const next = this.checks.map((entry) => entry.withToolProficiency(source));
    if (next.every((entry, index) => entry === this.checks[index])) {
      return this;
    }
    return new AnySkillCheck(next);
  }

  withTag(tag: AbilityCheckTag | readonly AbilityCheckTag[]): AnySkillCheck {
    const next = this.checks.map((entry) => entry.withTag(tag));
    if (next.every((entry, index) => entry === this.checks[index])) {
      return this;
    }
    return new AnySkillCheck(next);
  }
}

export type AbilityCheck = RawAbilityCheck | SkillCheck | AnySkillCheck;

export function abilityCheck(ability: Ability): RawAbilityCheck {
  return new RawAbilityCheck(ability);
}

export function skillCheck(target: Skill, ability?: Ability): SkillCheck {
  return new SkillCheck(target, ability);
}

export function anySkillCheck(
  checks: readonly AnySkillCheckCandidate[],
  ability?: Ability,
): AnySkillCheck {
  return new AnySkillCheck(checks, ability);
}

export interface AbilityCheckContext {
  readonly kind: "ability-check";
  readonly ability: Ability;
  readonly skill?: Skill;
  readonly proficiencyTier: ProficiencyTier;
  readonly toolProficiency?: ToolProficiency;
  readonly tags: readonly AbilityCheckTag[];
}

export interface AbilityCheckSubject {
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills: Skills;
}

function toolProficiencySource(tool: ToolProficiency): string {
  return tool.source !== undefined ? tool.source : "Tool Proficiency";
}

function resolveSkillAbility(target: Skill, skillSet: Skills, override?: Ability): Ability {
  if (override !== undefined) {
    return override;
  }
  const resolved = skillSet.defaultAbility(target);
  if (resolved !== undefined) {
    return resolved;
  }
  throw new RangeError(`No default ability registered for custom skill: ${target}`);
}

function buildCheckContext(
  check: RawAbilityCheck | SkillCheck,
  skillSet: Skills,
): AbilityCheckContext {
  const tool = check.toolProficiency;
  if (check instanceof SkillCheck) {
    const ability = resolveSkillAbility(check.skill, skillSet, check.ability);
    const proficiencyTier = skillSet.proficiency(check.skill);
    const base = {
      kind: "ability-check" as const,
      ability,
      skill: check.skill,
      proficiencyTier,
      tags: check.tags,
    };
    return Object.freeze(tool !== undefined ? { ...base, toolProficiency: tool } : base);
  }
  const proficiencyTier =
    skillSet.defaultHalfProficiency === HalfProficiencyScope.ALL_CHECKS
      ? ProficiencyTier.HALF
      : ProficiencyTier.NONE;
  const base = {
    kind: "ability-check" as const,
    ability: check.ability,
    proficiencyTier,
    tags: check.tags,
  };
  return Object.freeze(tool !== undefined ? { ...base, toolProficiency: tool } : base);
}

interface CheckModifier {
  readonly value: number;
  readonly source: string | undefined;
}

interface EvaluatedCheck {
  readonly test: D20Test<AbilityCheckContext>;
  readonly flatBonus: bigint;
}

function proficiencyModifier(
  context: AbilityCheckContext,
  pb: ProficiencyBonus,
): CheckModifier | undefined {
  if (context.toolProficiency !== undefined && !isProficientTier(context.proficiencyTier)) {
    return { value: pb.value, source: toolProficiencySource(context.toolProficiency) };
  }
  switch (context.proficiencyTier) {
    case ProficiencyTier.PROFICIENT:
      return { value: pb.value, source: "Proficiency" };
    case ProficiencyTier.EXPERTISE:
      return { value: pb.doubled, source: "Expertise" };
    case ProficiencyTier.HALF:
      return { value: pb.half, source: "Half Proficiency" };
    case ProficiencyTier.NONE:
      return undefined;
  }
}

function collectSkillModifiers(
  targetSkill: Skill,
  skillSet: Skills,
  abilities: AbilityScores,
): CheckModifier[] {
  const entries: CheckModifier[] = [];
  for (const bonus of skillSet.abilityBonuses) {
    if (bonus.skill !== targetSkill) {
      continue;
    }
    const raw = abilities.modifier(bonus.ability);
    const value = bonus.min !== undefined ? Math.max(raw, bonus.min) : raw;
    const source = bonus.source !== undefined ? bonus.source : bonus.ability;
    entries.push({ value, source });
  }
  for (const bonus of skillSet.flatBonuses) {
    if (bonus.skill === targetSkill) {
      entries.push({ value: bonus.value, source: bonus.source });
    }
  }
  return entries;
}

function applyAdvantageSources(
  test: D20Test<AbilityCheckContext>,
  context: AbilityCheckContext,
  skillSet: Skills,
): D20Test<AbilityCheckContext> {
  if (context.skill === undefined) {
    return test;
  }
  let next = test;
  for (const entry of skillSet.advantageSources) {
    if (entry.skill === context.skill) {
      next = next.withAdvantage(entry.source);
    }
  }
  if (context.toolProficiency !== undefined && isProficientTier(context.proficiencyTier)) {
    next = next.withAdvantage(toolProficiencySource(context.toolProficiency));
  }
  for (const entry of skillSet.disadvantageSources) {
    if (entry.skill === context.skill) {
      next = next.withDisadvantage(entry.source);
    }
  }
  return next;
}

function isProficientTier(tier: ProficiencyTier): boolean {
  switch (tier) {
    case ProficiencyTier.PROFICIENT:
    case ProficiencyTier.EXPERTISE:
      return true;
    case ProficiencyTier.HALF:
    case ProficiencyTier.NONE:
      return false;
  }
}

function applyFloors(
  test: D20Test<AbilityCheckContext>,
  context: AbilityCheckContext,
  skillSet: Skills,
): D20Test<AbilityCheckContext> {
  let next = test;
  if (context.skill !== undefined) {
    for (const entry of skillSet.floors) {
      if (entry.skill === context.skill) {
        next = next.withFloor(entry.minValue, entry.source);
      }
    }
  }
  if (isProficientTier(context.proficiencyTier) || context.toolProficiency !== undefined) {
    for (const entry of skillSet.proficientFloors) {
      next = next.withFloor(entry.minValue, entry.source);
    }
  }
  return next;
}

function evaluateCheck(
  subject: AbilityCheckSubject,
  check: RawAbilityCheck | SkillCheck,
): EvaluatedCheck {
  const context = buildCheckContext(check, subject.skills);
  const modifiers: CheckModifier[] = [
    { value: subject.abilities.modifier(context.ability), source: context.ability },
  ];
  const pbMod = proficiencyModifier(context, subject.proficiencyBonus);
  if (pbMod !== undefined) {
    modifiers.push(pbMod);
  }
  if (context.skill !== undefined) {
    modifiers.push(...collectSkillModifiers(context.skill, subject.skills, subject.abilities));
  }
  let test = d20Test(context);
  let flatBonus = 0n;
  for (const entry of modifiers) {
    test = test.plus(entry.value, entry.source);
    flatBonus += BigInt(entry.value);
  }
  const withAdvantage = applyAdvantageSources(test, context, subject.skills);
  return { test: applyFloors(withAdvantage, context, subject.skills), flatBonus };
}

function dieWeight(face: number, test: D20Test<AbilityCheckContext>): number {
  if (test.hasAdvantage) return 2 * face - 1;
  if (test.hasDisadvantage) return 41 - 2 * face;
  return 20;
}

function expectedValue400(evaluated: EvaluatedCheck): bigint {
  const floor = evaluated.test.floor !== undefined ? evaluated.test.floor.minValue : 1;
  let dieSum = 0;
  for (let face = 1; face <= 20; face++) {
    dieSum += dieWeight(face, evaluated.test) * Math.max(face, floor);
  }
  return 400n * evaluated.flatBonus + BigInt(dieSum);
}

function selectBestCheck(subject: AbilityCheckSubject, checks: readonly SkillCheck[]): EvaluatedCheck {
  let best = evaluateCheck(subject, checks[0]!);
  let bestExpectedValue = expectedValue400(best);
  for (let i = 1; i < checks.length; i++) {
    const candidate = evaluateCheck(subject, checks[i]!);
    const expectedValue = expectedValue400(candidate);
    if (expectedValue > bestExpectedValue) {
      best = candidate;
      bestExpectedValue = expectedValue;
    }
  }
  return best;
}

function passiveScoreOf({ test, flatBonus }: EvaluatedCheck): number {
  const adjustment = test.hasAdvantage ? 5 : test.hasDisadvantage ? -5 : 0;
  const base = 10 + adjustment;
  const clampedBase = test.floor !== undefined ? Math.max(test.floor.minValue, base) : base;
  const score = Number(BigInt(clampedBase) + flatBonus);
  assertSafeInteger(score, "passive score");
  return score;
}

function maxPassiveScore(subject: AbilityCheckSubject, checks: readonly SkillCheck[]): number {
  let best = passiveScoreOf(evaluateCheck(subject, checks[0]!));
  for (let i = 1; i < checks.length; i++) {
    best = Math.max(best, passiveScoreOf(evaluateCheck(subject, checks[i]!)));
  }
  return best;
}

export class AbilityCheckProfile implements AbilityCheckSubject {
  readonly abilities: AbilityScores;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly skills: Skills;

  constructor(subject: AbilityCheckSubject) {
    this.abilities = subject.abilities;
    this.proficiencyBonus = subject.proficiencyBonus;
    this.skills = subject.skills;
    Object.freeze(this);
  }

  d20Test(check: AbilityCheck): D20Test<AbilityCheckContext> {
    return check instanceof AnySkillCheck
      ? selectBestCheck(this, check.checks).test
      : evaluateCheck(this, check).test;
  }

  passiveScore(check: AbilityCheck): number {
    return check instanceof AnySkillCheck
      ? maxPassiveScore(this, check.checks)
      : passiveScoreOf(evaluateCheck(this, check));
  }
}
