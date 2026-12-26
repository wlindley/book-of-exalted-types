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

function applyProficiencyBonus(
  test: D20Test<AbilityCheckContext>,
  context: AbilityCheckContext,
  pb: ProficiencyBonus,
): D20Test<AbilityCheckContext> {
  if (context.toolProficiency !== undefined && !isProficientTier(context.proficiencyTier)) {
    return test.plus(pb.value, toolProficiencySource(context.toolProficiency));
  }
  switch (context.proficiencyTier) {
    case ProficiencyTier.PROFICIENT:
      return test.plus(pb.value, "Proficiency");
    case ProficiencyTier.EXPERTISE:
      return test.plus(pb.doubled, "Expertise");
    case ProficiencyTier.HALF:
      return test.plus(pb.half, "Half Proficiency");
    case ProficiencyTier.NONE:
      return test;
  }
}

function applyAbilityBonuses(
  test: D20Test<AbilityCheckContext>,
  targetSkill: Skill | undefined,
  skillSet: Skills,
  abilities: AbilityScores,
): D20Test<AbilityCheckContext> {
  if (targetSkill === undefined) {
    return test;
  }
  let next = test;
  for (const bonus of skillSet.abilityBonuses) {
    if (bonus.skill !== targetSkill) {
      continue;
    }
    const raw = abilities.modifier(bonus.ability);
    const applied = bonus.min !== undefined ? Math.max(raw, bonus.min) : raw;
    const source = bonus.source !== undefined ? bonus.source : bonus.ability;
    next = next.plus(applied, source);
  }
  return next;
}

function applyFlatBonuses(
  test: D20Test<AbilityCheckContext>,
  targetSkill: Skill | undefined,
  skillSet: Skills,
): D20Test<AbilityCheckContext> {
  if (targetSkill === undefined) {
    return test;
  }
  let next = test;
  for (const bonus of skillSet.flatBonuses) {
    if (bonus.skill === targetSkill) {
      next = next.plus(bonus.value, bonus.source);
    }
  }
  return next;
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
    const context = buildCheckContext(check, this.skills);
    const base = d20Test(context).plus(this.abilities.modifier(context.ability), context.ability);
    const withProficiency = applyProficiencyBonus(base, context, this.proficiencyBonus);
    const withAbilityBonuses = applyAbilityBonuses(
      withProficiency,
      context.skill,
      this.skills,
      this.abilities,
    );
    const withFlatBonuses = applyFlatBonuses(withAbilityBonuses, context.skill, this.skills);
    const withAdvantage = applyAdvantageSources(withFlatBonuses, context, this.skills);
    return applyFloors(withAdvantage, context, this.skills);
  }
}
