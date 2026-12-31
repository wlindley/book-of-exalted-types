import type { TargetOutcome } from "../d20-test/index.js";
import { assertIntegerInRange } from "../internal/validation.js";
import { DeathSaveEvaluator } from "./saving-throw-profile.js";

export enum DeathSaveStatus {
  DYING = "dying",
  STABLE = "stable",
  DEAD = "dead",
}

export enum DeathSaveEffect {
  REGAINED_HIT_POINT = "regained-hit-point",
  SUCCESS = "success",
  FAILURE = "failure",
  CRITICAL_FAILURE = "critical-failure",
}

export interface DeathSavesInit {
  readonly status?: DeathSaveStatus;
  readonly successes?: number;
  readonly failures?: number;
}

export interface DeathSaveDamageOptions {
  readonly critical?: boolean;
}

let createDeathSaveTransition!: <TContext>(
  outcome: TargetOutcome<TContext>,
  effect: DeathSaveEffect,
  previous: DeathSaves,
  next: DeathSaves,
) => DeathSaveTransition<TContext>;

export class DeathSaveTransition<TContext = unknown> {
  readonly outcome: TargetOutcome<TContext>;
  readonly effect: DeathSaveEffect;
  readonly previous: DeathSaves;
  readonly next: DeathSaves;

  private constructor(
    outcome: TargetOutcome<TContext>,
    effect: DeathSaveEffect,
    previous: DeathSaves,
    next: DeathSaves,
  ) {
    this.outcome = outcome;
    this.effect = effect;
    this.previous = previous;
    this.next = next;
    Object.freeze(this);
  }

  static {
    createDeathSaveTransition = (outcome, effect, previous, next) =>
      new DeathSaveTransition(outcome, effect, previous, next);
  }

  get successesAdded(): number {
    return this.effect === DeathSaveEffect.SUCCESS ? 1 : 0;
  }

  get failuresAdded(): number {
    switch (this.effect) {
      case DeathSaveEffect.FAILURE:
        return 1;
      case DeathSaveEffect.CRITICAL_FAILURE:
        return 2;
      case DeathSaveEffect.SUCCESS:
      case DeathSaveEffect.REGAINED_HIT_POINT:
        return 0;
    }
  }

  get hitPointsRegained(): number {
    return this.effect === DeathSaveEffect.REGAINED_HIT_POINT ? 1 : 0;
  }
}

function validateDeathSavesState(status: DeathSaveStatus, successes: number, failures: number): void {
  const maxSuccesses = status === DeathSaveStatus.STABLE ? 0 : 2;
  const minFailures = status === DeathSaveStatus.DEAD ? 3 : 0;
  const maxFailures = status === DeathSaveStatus.DYING ? 2 : minFailures;
  assertIntegerInRange(successes, 0, maxSuccesses, "successes");
  assertIntegerInRange(failures, minFailures, maxFailures, "failures");
}

function classifyDeathSaveOutcome<TContext>(outcome: TargetOutcome<TContext>): DeathSaveEffect {
  if (!outcome.rolled || outcome.override !== undefined) {
    return outcome.succeeded ? DeathSaveEffect.SUCCESS : DeathSaveEffect.FAILURE;
  }
  if (outcome.result.rawD20 === 1) return DeathSaveEffect.CRITICAL_FAILURE;
  const criticalFace =
    outcome.evaluator instanceof DeathSaveEvaluator ? outcome.evaluator.criticalSuccessFace : 20;
  if (outcome.result.rawD20 >= criticalFace) return DeathSaveEffect.REGAINED_HIT_POINT;
  return outcome.succeeded ? DeathSaveEffect.SUCCESS : DeathSaveEffect.FAILURE;
}

function advanceFailures(successes: number, failures: number, delta: number): DeathSaves {
  const totalFailures = failures + delta;
  return totalFailures >= 3
    ? new DeathSaves({ status: DeathSaveStatus.DEAD, successes, failures: 3 })
    : new DeathSaves({ status: DeathSaveStatus.DYING, successes, failures: totalFailures });
}

function nextStateForEffect(current: DeathSaves, effect: DeathSaveEffect): DeathSaves {
  switch (effect) {
    case DeathSaveEffect.REGAINED_HIT_POINT:
      return EMPTY_DEATH_SAVES;
    case DeathSaveEffect.SUCCESS:
      return current.successes + 1 >= 3
        ? STABLE_DEATH_SAVES
        : new DeathSaves({
            status: DeathSaveStatus.DYING,
            successes: current.successes + 1,
            failures: current.failures,
          });
    case DeathSaveEffect.FAILURE:
      return advanceFailures(current.successes, current.failures, 1);
    case DeathSaveEffect.CRITICAL_FAILURE:
      return advanceFailures(current.successes, current.failures, 2);
  }
}

export class DeathSaves {
  readonly status: DeathSaveStatus;
  readonly successes: number;
  readonly failures: number;

  constructor(init: DeathSavesInit = {}) {
    const status = init.status ?? DeathSaveStatus.DYING;
    const successes = (init.successes ?? 0) + 0;
    const failures = (init.failures ?? (status === DeathSaveStatus.DEAD ? 3 : 0)) + 0;
    validateDeathSavesState(status, successes, failures);
    this.status = status;
    this.successes = successes;
    this.failures = failures;
    Object.freeze(this);
  }

  applySave<TContext>(outcome: TargetOutcome<TContext>): DeathSaveTransition<TContext> {
    if (this.status !== DeathSaveStatus.DYING) {
      throw new RangeError(`Cannot apply a death saving throw when status is ${this.status}`);
    }
    const effect = classifyDeathSaveOutcome(outcome);
    return createDeathSaveTransition(outcome, effect, this, nextStateForEffect(this, effect));
  }

  applyDamage(options?: DeathSaveDamageOptions): DeathSaves {
    if (this.status === DeathSaveStatus.DEAD) return this;
    return advanceFailures(this.successes, this.failures, options?.critical ? 2 : 1);
  }

  stabilize(): DeathSaves {
    if (this.status === DeathSaveStatus.DEAD) throw new RangeError("Cannot stabilize a dead creature");
    return this.status === DeathSaveStatus.STABLE ? this : STABLE_DEATH_SAVES;
  }

  reset(): DeathSaves {
    return this.status === DeathSaveStatus.DYING && this.successes === 0 && this.failures === 0
      ? this
      : EMPTY_DEATH_SAVES;
  }
}

const EMPTY_DEATH_SAVES = new DeathSaves();
const STABLE_DEATH_SAVES = new DeathSaves({ status: DeathSaveStatus.STABLE });

export function deathSaves(): DeathSaves {
  return EMPTY_DEATH_SAVES;
}
