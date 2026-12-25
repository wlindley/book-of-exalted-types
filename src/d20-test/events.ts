import type { RandomGenerator } from "../dice/index.js";
import type { D20Test } from "./d20-test.js";
import type { D20TestResult } from "./d20-test-result.js";
import type { OpposedOutcome } from "./opposed-outcome.js";
import { rollD20Test } from "./roll-core.js";
import type { TargetOutcome } from "./target-outcome.js";

export type ContestOutcome<TContext = unknown> =
  | TargetOutcome<TContext>
  | OpposedOutcome<TContext>;

export type ResolvedOutcome<TContext = unknown> =
  | D20TestResult<TContext>
  | ContestOutcome<TContext>;

export class ShortCircuitDecision {
  readonly succeeded: boolean;
  readonly source?: string;

  constructor(succeeded: boolean, source?: string) {
    this.succeeded = succeeded;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }
}

export abstract class BeforeRollEvent<TContext = unknown> {
  readonly test: D20Test<TContext>;
  abstract readonly canShortCircuit: boolean;

  protected constructor(test: D20Test<TContext>) {
    this.test = test;
  }
}

export class StandaloneBeforeRollEvent<TContext = unknown> extends BeforeRollEvent<TContext> {
  readonly canShortCircuit = false as const;

  constructor(test: D20Test<TContext>) {
    super(test);
    Object.freeze(this);
  }
}

export class ContestBeforeRollEvent<TContext = unknown> extends BeforeRollEvent<TContext> {
  readonly canShortCircuit = true as const;

  constructor(test: D20Test<TContext>) {
    super(test);
    Object.freeze(this);
  }

  fail(source?: string): ShortCircuitDecision {
    return new ShortCircuitDecision(false, source);
  }

  succeed(source?: string): ShortCircuitDecision {
    return new ShortCircuitDecision(true, source);
  }
}

export type AnyBeforeRollEvent<TContext = unknown> =
  | StandaloneBeforeRollEvent<TContext>
  | ContestBeforeRollEvent<TContext>;

export abstract class AfterRollEvent<TContext = unknown> {
  readonly test: D20Test<TContext>;
  readonly rng: RandomGenerator;
  abstract readonly rolled: boolean;

  protected constructor(test: D20Test<TContext>, rng: RandomGenerator) {
    this.test = test;
    this.rng = rng;
  }

  roll(test: D20Test<TContext>): D20TestResult<TContext> {
    return rollD20Test(test, this.rng);
  }
}

export class RolledAfterRollEvent<TContext = unknown> extends AfterRollEvent<TContext> {
  readonly rolled = true as const;
  readonly result: D20TestResult<TContext>;

  constructor(
    test: D20Test<TContext>,
    result: D20TestResult<TContext>,
    rng: RandomGenerator,
  ) {
    super(test, rng);
    this.result = result;
    Object.freeze(this);
  }
}

export class SkippedAfterRollEvent<TContext = unknown> extends AfterRollEvent<TContext> {
  readonly rolled = false as const;
  readonly forced: ShortCircuitDecision;

  constructor(
    test: D20Test<TContext>,
    forced: ShortCircuitDecision,
    rng: RandomGenerator,
  ) {
    super(test, rng);
    this.forced = forced;
    Object.freeze(this);
  }

  fail(source?: string): ShortCircuitDecision {
    return new ShortCircuitDecision(false, source);
  }

  succeed(source?: string): ShortCircuitDecision {
    return new ShortCircuitDecision(true, source);
  }
}

export type AnyAfterRollEvent<TContext = unknown> =
  | RolledAfterRollEvent<TContext>
  | SkippedAfterRollEvent<TContext>;

export class AfterEvaluateEvent<TContext = unknown> {
  readonly outcome: ContestOutcome<TContext>;
  readonly rng: RandomGenerator;

  constructor(outcome: ContestOutcome<TContext>, rng: RandomGenerator) {
    this.outcome = outcome;
    this.rng = rng;
    Object.freeze(this);
  }

  roll(test: D20Test<TContext>): D20TestResult<TContext> {
    return rollD20Test(test, this.rng);
  }
}

export class ResolvedEvent<TContext = unknown> {
  readonly outcome: ResolvedOutcome<TContext>;

  constructor(outcome: ResolvedOutcome<TContext>) {
    this.outcome = outcome;
    Object.freeze(this);
  }
}
