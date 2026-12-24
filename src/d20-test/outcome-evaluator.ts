export interface TargetRollSnapshot {
  readonly rawD20: number;
  readonly total: number;
}

export interface TargetOutcomeEvaluator {
  evaluate(roll: TargetRollSnapshot, target: number): boolean;
}

export class MeetOrBeatEvaluator implements TargetOutcomeEvaluator {
  constructor() {
    Object.freeze(this);
  }

  evaluate(roll: TargetRollSnapshot, target: number): boolean {
    return roll.total >= target;
  }
}

export const MEET_OR_BEAT_EVALUATOR = new MeetOrBeatEvaluator();

export interface OutcomeOverride {
  readonly succeeded: boolean;
  readonly source?: string;
}

export function createOutcomeOverride(
  succeeded: boolean,
  source?: string,
): OutcomeOverride {
  return Object.freeze(source !== undefined ? { succeeded, source } : { succeeded });
}

export abstract class D20TestOutcome {
  abstract readonly rolled: boolean;
  abstract readonly naturalSucceeded: boolean;
  readonly override: OutcomeOverride | undefined;

  protected constructor(override: OutcomeOverride | undefined) {
    this.override = override;
  }

  get succeeded(): boolean {
    return this.override !== undefined ? this.override.succeeded : this.naturalSucceeded;
  }

  abstract withOverride(succeeded: boolean, source?: string): D20TestOutcome;
}
