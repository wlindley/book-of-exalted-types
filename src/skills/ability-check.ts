import type { Ability, AbilityScores, ProficiencyBonus } from "../abilities/index.js";
import { d20Test, type D20Test } from "../d20-test/index.js";
import { assertAbility, skill, type Skill } from "./skill.js";
import { HalfProficiencyScope, ProficiencyTier, type Skills } from "./skills.js";

export interface ToolProficiency {
  readonly source?: string;
}

function freezeToolProficiency(entry: ToolProficiency): ToolProficiency {
  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    throw new TypeError("toolProficiency must be an object");
  }
  return Object.freeze(entry.source !== undefined ? { source: entry.source } : {});
}

export class RawAbilityCheck {
  readonly kind = "ability" as const;
  readonly ability: Ability;
  readonly toolProficiency?: ToolProficiency;

  constructor(ability: Ability, toolProficiency?: ToolProficiency) {
    assertAbility(ability);
    this.ability = ability;
    if (toolProficiency !== undefined) {
      this.toolProficiency = freezeToolProficiency(toolProficiency);
    }
    Object.freeze(this);
  }

  withToolProficiency(source?: string): RawAbilityCheck {
    if (this.toolProficiency !== undefined && this.toolProficiency.source === source) {
      return this;
    }
    return new RawAbilityCheck(this.ability, source !== undefined ? { source } : {});
  }
}

export class SkillCheck {
  readonly kind = "skill" as const;
  readonly skill: Skill;
  readonly ability?: Ability;
  readonly toolProficiency?: ToolProficiency;

  constructor(target: Skill, ability?: Ability, toolProficiency?: ToolProficiency) {
    this.skill = skill(target);
    if (ability !== undefined) {
      assertAbility(ability);
      this.ability = ability;
    }
    if (toolProficiency !== undefined) {
      this.toolProficiency = freezeToolProficiency(toolProficiency);
    }
    Object.freeze(this);
  }

  withToolProficiency(source?: string): SkillCheck {
    if (this.toolProficiency !== undefined && this.toolProficiency.source === source) {
      return this;
    }
    return new SkillCheck(this.skill, this.ability, source !== undefined ? { source } : {});
  }
}

export type AbilityCheck = RawAbilityCheck | SkillCheck;

export function abilityCheck(ability: Ability): RawAbilityCheck {
  return new RawAbilityCheck(ability);
}

export function skillCheck(target: Skill, ability?: Ability): SkillCheck {
  return new SkillCheck(target, ability);
}

export interface AbilityCheckContext {
  readonly kind: "ability-check";
  readonly ability: Ability;
  readonly skill?: Skill;
  readonly proficiencyTier: ProficiencyTier;
  readonly toolProficiency?: ToolProficiency;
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
    assertAbility(override);
    return override;
  }
  const resolved = skillSet.defaultAbility(target);
  if (resolved !== undefined) {
    return resolved;
  }
  throw new RangeError(`No default ability registered for custom skill: ${target}`);
}

function buildCheckContext(check: AbilityCheck, skillSet: Skills): AbilityCheckContext {
  const tool =
    check.toolProficiency !== undefined ? freezeToolProficiency(check.toolProficiency) : undefined;
  if (check.kind === "skill") {
    const normalizedSkill = skill(check.skill);
    const ability = resolveSkillAbility(normalizedSkill, skillSet, check.ability);
    const proficiencyTier = skillSet.proficiency(normalizedSkill);
    const base = {
      kind: "ability-check" as const,
      ability,
      skill: normalizedSkill,
      proficiencyTier,
    };
    return Object.freeze(tool !== undefined ? { ...base, toolProficiency: tool } : base);
  }
  assertAbility(check.ability);
  const proficiencyTier =
    skillSet.defaultHalfProficiency === HalfProficiencyScope.ALL_CHECKS
      ? ProficiencyTier.HALF
      : ProficiencyTier.NONE;
  return Object.freeze(
    tool !== undefined
      ? { kind: "ability-check", ability: check.ability, proficiencyTier, toolProficiency: tool }
      : { kind: "ability-check", ability: check.ability, proficiencyTier },
  );
}

interface CheckModifier {
  readonly value: number;
  readonly source: string | undefined;
}

interface EvaluatedCheck {
  readonly test: D20Test<AbilityCheckContext>;
  readonly flatBonus: number;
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

function evaluateCheck(subject: AbilityCheckSubject, check: AbilityCheck): EvaluatedCheck {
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
  let flatBonus = 0;
  for (const entry of modifiers) {
    test = test.plus(entry.value, entry.source);
    flatBonus += entry.value;
  }
  const withAdvantage = applyAdvantageSources(test, context, subject.skills);
  return { test: applyFloors(withAdvantage, context, subject.skills), flatBonus };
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
    return evaluateCheck(this, check).test;
  }

  passiveScore(check: AbilityCheck): number {
    const { test, flatBonus } = evaluateCheck(this, check);
    const adjustment = test.hasAdvantage ? 5 : test.hasDisadvantage ? -5 : 0;
    const base = 10 + adjustment;
    const clampedBase = test.floor !== undefined ? Math.max(test.floor.minValue, base) : base;
    return clampedBase + flatBonus + 0;
  }
}
