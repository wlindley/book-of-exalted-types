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

function validateDeathSavesState(status: DeathSaveStatus, successes: number, failures: number): void {
  const maxSuccesses = status === DeathSaveStatus.STABLE ? 0 : 2;
  const minFailures = status === DeathSaveStatus.DEAD ? 3 : 0;
  const maxFailures = status === DeathSaveStatus.DYING ? 2 : minFailures;
  assertIntegerInRange(successes, 0, maxSuccesses, "successes");
  assertIntegerInRange(failures, minFailures, maxFailures, "failures");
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
