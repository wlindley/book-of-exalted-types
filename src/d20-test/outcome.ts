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
  abstract readonly kind: string;
  abstract readonly rolled: boolean;
  abstract readonly naturalSucceeded: boolean;
  readonly override: OutcomeOverride | undefined;

  protected constructor(override: OutcomeOverride | undefined) {
    this.override =
      override !== undefined
        ? createOutcomeOverride(override.succeeded, override.source)
        : undefined;
  }

  get succeeded(): boolean {
    return this.override !== undefined ? this.override.succeeded : this.naturalSucceeded;
  }

  abstract withOverride(succeeded: boolean, source?: string): D20TestOutcome;
}
