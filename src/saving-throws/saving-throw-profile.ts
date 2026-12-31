import {
  Ability,
  ProficiencyBonus,
  type AbilityScoreLookup,
} from "../abilities/index.js";
import {
  d20Test,
  type D20Test,
  type TargetOutcomeEvaluator,
  type TargetRollSnapshot,
} from "../d20-test/index.js";
import { assertIntegerInRange, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { savingThrows, type SavingThrows } from "./saving-throws.js";
import { CONCENTRATION_SAVE, DEATH_SAVE, matchesSaveScope, type SaveTarget } from "./scope.js";

export interface VoluntaryFailure {
  readonly source?: string;
}

export const DEATH_SAVE_DC = 10;

const DEFAULT_VOLUNTARY_FAILURE_SOURCE = "Chose to fail";
const ZERO_PROFICIENCY_BONUS = new ProficiencyBonus(0);

function freezeVoluntaryFailure(entry: VoluntaryFailure): VoluntaryFailure {
  return Object.freeze(entry.source !== undefined ? { source: entry.source } : {});
}

export class DeathSaveEvaluator implements TargetOutcomeEvaluator {
  readonly kind = "death-save" as const;
  readonly criticalSuccessFace: number;

  constructor(criticalSuccessFace = 20) {
    assertIntegerInRange(criticalSuccessFace, 2, 20, "criticalSuccessFace");
    this.criticalSuccessFace = criticalSuccessFace;
    Object.freeze(this);
  }

  evaluate(roll: TargetRollSnapshot, target: number): boolean {
    if (roll.rawD20 === 1) return false;
    if (roll.rawD20 >= this.criticalSuccessFace) return true;
    return roll.total >= target;
  }
}

export class AbilitySavingThrow {
  readonly kind = "ability" as const;
  readonly ability: Ability;
  readonly voluntaryFailure?: VoluntaryFailure;

  constructor(ability: Ability, voluntaryFailure?: VoluntaryFailure) {
    this.ability = ability;
    if (voluntaryFailure !== undefined) {
      this.voluntaryFailure = freezeVoluntaryFailure(voluntaryFailure);
    }
    Object.freeze(this);
  }

  withVoluntaryFailure(source?: string): AbilitySavingThrow {
    if (this.voluntaryFailure !== undefined && this.voluntaryFailure.source === source) {
      return this;
    }
    return new AbilitySavingThrow(this.ability, source !== undefined ? { source } : {});
  }
}

export class ConcentrationSavingThrow {
  readonly kind = "concentration" as const;
  readonly ability = Ability.CON;
  readonly voluntaryFailure?: VoluntaryFailure;

  constructor(voluntaryFailure?: VoluntaryFailure) {
    if (voluntaryFailure !== undefined) {
      this.voluntaryFailure = freezeVoluntaryFailure(voluntaryFailure);
    }
    Object.freeze(this);
  }

  withVoluntaryFailure(source?: string): ConcentrationSavingThrow {
    if (this.voluntaryFailure !== undefined && this.voluntaryFailure.source === source) {
      return this;
    }
    return new ConcentrationSavingThrow(source !== undefined ? { source } : {});
  }
}

export class DeathSavingThrow {
  readonly kind = "death" as const;
  readonly voluntaryFailure?: VoluntaryFailure;

  constructor(voluntaryFailure?: VoluntaryFailure) {
    if (voluntaryFailure !== undefined) {
      this.voluntaryFailure = freezeVoluntaryFailure(voluntaryFailure);
    }
    Object.freeze(this);
  }

  withVoluntaryFailure(source?: string): DeathSavingThrow {
    if (this.voluntaryFailure !== undefined && this.voluntaryFailure.source === source) {
      return this;
    }
    return new DeathSavingThrow(source !== undefined ? { source } : {});
  }
}

const DEFAULT_CONCENTRATION_SAVE = new ConcentrationSavingThrow();
const DEFAULT_DEATH_SAVE = new DeathSavingThrow();

export type SavingThrow = AbilitySavingThrow | ConcentrationSavingThrow | DeathSavingThrow;

export function savingThrow(ability: Ability): AbilitySavingThrow {
  return new AbilitySavingThrow(ability);
}

export function concentrationSavingThrow(): ConcentrationSavingThrow {
  return DEFAULT_CONCENTRATION_SAVE;
}

export function deathSavingThrow(): DeathSavingThrow {
  return DEFAULT_DEATH_SAVE;
}

export function concentrationSaveDc(damage: number): number {
  assertSafeIntegerAtLeast(damage, 1, "damage");
  return Math.min(30, Math.max(10, Math.floor(damage / 2)));
}

export interface AbilitySavingThrowContext {
  readonly kind: "saving-throw";
  readonly saveKind: "ability";
  readonly ability: Ability;
  readonly isConcentration: boolean;
  readonly proficient: boolean;
}

export interface DeathSavingThrowContext {
  readonly kind: "saving-throw";
  readonly saveKind: "death";
  readonly proficient: boolean;
  readonly criticalSuccessFace: number;
}

export type SavingThrowContext = AbilitySavingThrowContext | DeathSavingThrowContext;

export interface SavingThrowSubject {
  readonly abilities?: AbilityScoreLookup;
  readonly proficiencyBonus?: ProficiencyBonus;
  readonly savingThrows?: SavingThrows;
}

function applySaveBonuses<TContext>(
  test: D20Test<TContext>,
  target: SaveTarget,
  saves: SavingThrows,
  abilities: AbilityScoreLookup | undefined,
): D20Test<TContext> {
  let next = test;
  for (const bonus of saves.abilityBonuses) {
    if (!matchesSaveScope(bonus.scope, target)) continue;
    const raw = abilities?.modifier(bonus.ability);
    if (raw === undefined) continue;
    const value = bonus.min !== undefined ? Math.max(raw, bonus.min) : raw;
    next = next.plus(value, bonus.source ?? bonus.ability);
  }
  for (const bonus of saves.flatBonuses) {
    if (matchesSaveScope(bonus.scope, target)) {
      next = next.plus(bonus.value, bonus.source);
    }
  }
  return next;
}

function applySaveRollRules<TContext>(
  test: D20Test<TContext>,
  target: SaveTarget,
  saves: SavingThrows,
): D20Test<TContext> {
  let next = test;
  for (const entry of saves.advantageSources) {
    if (matchesSaveScope(entry.scope, target)) {
      next = next.withAdvantage(entry.source);
    }
  }
  for (const entry of saves.disadvantageSources) {
    if (matchesSaveScope(entry.scope, target)) {
      next = next.withDisadvantage(entry.source);
    }
  }
  for (const entry of saves.floors) {
    if (matchesSaveScope(entry.scope, target)) {
      next = next.withFloor(entry.minValue, entry.source);
    }
  }
  return next;
}

export class SavingThrowProfile implements SavingThrowSubject {
  readonly abilities?: AbilityScoreLookup;
  readonly proficiencyBonus: ProficiencyBonus;
  readonly savingThrows: SavingThrows;

  constructor(subject: SavingThrowSubject = {}) {
    if (subject.abilities !== undefined) {
      this.abilities = subject.abilities;
    }
    this.proficiencyBonus = subject.proficiencyBonus ?? ZERO_PROFICIENCY_BONUS;
    this.savingThrows = subject.savingThrows ?? savingThrows();
    Object.freeze(this);
  }

  d20Test(save: DeathSavingThrow): D20Test<DeathSavingThrowContext>;
  d20Test(
    save: AbilitySavingThrow | ConcentrationSavingThrow,
  ): D20Test<AbilitySavingThrowContext>;
  d20Test(save: SavingThrow): D20Test<SavingThrowContext>;
  d20Test(save: SavingThrow): D20Test<SavingThrowContext> {
    if (save instanceof DeathSavingThrow) {
      return this.#buildDeathSaveTest(save);
    }
    return this.#buildAbilitySaveTest(save);
  }

  #buildAbilitySaveTest(
    save: AbilitySavingThrow | ConcentrationSavingThrow,
  ): D20Test<AbilitySavingThrowContext> {
    const isConcentration = save instanceof ConcentrationSavingThrow;
    const target: SaveTarget = isConcentration ? CONCENTRATION_SAVE : save.ability;
    const proficient = this.savingThrows.proficient(target);
    const context: AbilitySavingThrowContext = Object.freeze({
      kind: "saving-throw",
      saveKind: "ability",
      ability: save.ability,
      isConcentration,
      proficient,
    });
    const abilityModifier = this.abilities?.modifier(save.ability);
    if (abilityModifier === undefined) {
      return d20Test(context).withForcedOutcome(false, `No ${save.ability} score`);
    }
    const base = d20Test(context).plus(abilityModifier, save.ability);
    return this.#applyCommonModifiers(base, target, proficient, save.voluntaryFailure);
  }

  #buildDeathSaveTest(save: DeathSavingThrow): D20Test<DeathSavingThrowContext> {
    const proficient = this.savingThrows.proficient(DEATH_SAVE);
    const criticalSuccessFace = this.savingThrows.deathSaveCriticalFace?.minFace ?? 20;
    const context: DeathSavingThrowContext = Object.freeze({
      kind: "saving-throw",
      saveKind: "death",
      proficient,
      criticalSuccessFace,
    });
    const base = d20Test(context).withEvaluator(new DeathSaveEvaluator(criticalSuccessFace));
    return this.#applyCommonModifiers(base, DEATH_SAVE, proficient, save.voluntaryFailure);
  }

  #applyCommonModifiers<TContext>(
    test: D20Test<TContext>,
    target: SaveTarget,
    proficient: boolean,
    voluntaryFailure: VoluntaryFailure | undefined,
  ): D20Test<TContext> {
    let next = proficient ? test.plus(this.proficiencyBonus.value, "Proficiency") : test;
    next = applySaveBonuses(next, target, this.savingThrows, this.abilities);
    next = applySaveRollRules(next, target, this.savingThrows);
    if (voluntaryFailure === undefined) return next;
    return next.withForcedOutcome(false, voluntaryFailure.source ?? DEFAULT_VOLUNTARY_FAILURE_SOURCE);
  }
}
