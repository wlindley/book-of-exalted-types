import { assertIntegerInRange } from "../internal/validation.js";

export enum DeathSaveStatus {
  DYING = "dying",
  STABLE = "stable",
  DEAD = "dead",
}

export interface DeathSavesInit {
  readonly status?: DeathSaveStatus;
  readonly successes?: number;
  readonly failures?: number;
}

export interface DeathSaveDamageOptions {
  readonly critical?: boolean;
}

function validateDeathSavesState(status: DeathSaveStatus, successes: number, failures: number): void {
  const maxSuccesses = status === DeathSaveStatus.STABLE ? 0 : 2;
  const minFailures = status === DeathSaveStatus.DEAD ? 3 : 0;
  const maxFailures = status === DeathSaveStatus.DYING ? 2 : minFailures;
  assertIntegerInRange(successes, 0, maxSuccesses, "successes");
  assertIntegerInRange(failures, minFailures, maxFailures, "failures");
}

function advanceFailures(successes: number, failures: number, delta: number): DeathSaves {
  const totalFailures = failures + delta;
  return totalFailures >= 3
    ? new DeathSaves({ status: DeathSaveStatus.DEAD, successes, failures: 3 })
    : new DeathSaves({ status: DeathSaveStatus.DYING, successes, failures: totalFailures });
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
