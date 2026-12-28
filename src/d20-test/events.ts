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

export let createShortCircuitDecision!: (
  succeeded: boolean,
  source?: string,
) => ShortCircuitDecision;

export class ShortCircuitDecision {
  readonly succeeded: boolean;
  readonly source?: string;

  private constructor(succeeded: boolean, source?: string) {
    this.succeeded = succeeded;
    if (source !== undefined) {
      this.source = source;
    }
    Object.freeze(this);
  }

  static {
    createShortCircuitDecision = (succeeded, source) =>
      new ShortCircuitDecision(succeeded, source);
  }
}

export abstract class BeforeRollEvent<TContext = unknown> {
  readonly test: D20Test<TContext>;
  abstract readonly canShortCircuit: boolean;

  protected constructor(test: D20Test<TContext>) {
    this.test = test;
  }
}

export let createStandaloneBeforeRollEvent!: <TContext>(
  test: D20Test<TContext>,
) => StandaloneBeforeRollEvent<TContext>;

export class StandaloneBeforeRollEvent<TContext = unknown> extends BeforeRollEvent<TContext> {
  readonly canShortCircuit = false as const;

  private constructor(test: D20Test<TContext>) {
    super(test);
    Object.freeze(this);
  }

  static {
    createStandaloneBeforeRollEvent = <TContext>(test: D20Test<TContext>) =>
      new StandaloneBeforeRollEvent(test);
  }
}

export let createContestBeforeRollEvent!: <TContext>(
  test: D20Test<TContext>,
) => ContestBeforeRollEvent<TContext>;

export class ContestBeforeRollEvent<TContext = unknown> extends BeforeRollEvent<TContext> {
  readonly canShortCircuit = true as const;

  private constructor(test: D20Test<TContext>) {
    super(test);
    Object.freeze(this);
  }

  static {
    createContestBeforeRollEvent = <TContext>(test: D20Test<TContext>) =>
      new ContestBeforeRollEvent(test);
  }

  fail(source?: string): ShortCircuitDecision {
    return createShortCircuitDecision(false, source);
  }

  succeed(source?: string): ShortCircuitDecision {
    return createShortCircuitDecision(true, source);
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

export let createRolledAfterRollEvent!: <TContext>(
  test: D20Test<TContext>,
  result: D20TestResult<TContext>,
  rng: RandomGenerator,
) => RolledAfterRollEvent<TContext>;

export class RolledAfterRollEvent<TContext = unknown> extends AfterRollEvent<TContext> {
  readonly rolled = true as const;
  readonly result: D20TestResult<TContext>;

  private constructor(
    test: D20Test<TContext>,
    result: D20TestResult<TContext>,
    rng: RandomGenerator,
  ) {
    super(test, rng);
    this.result = result;
    Object.freeze(this);
  }

  static {
    createRolledAfterRollEvent = <TContext>(
      test: D20Test<TContext>,
      result: D20TestResult<TContext>,
      rng: RandomGenerator,
    ) => new RolledAfterRollEvent(test, result, rng);
  }
}

export let createSkippedAfterRollEvent!: <TContext>(
  test: D20Test<TContext>,
  forced: ShortCircuitDecision,
  rng: RandomGenerator,
) => SkippedAfterRollEvent<TContext>;

export class SkippedAfterRollEvent<TContext = unknown> extends AfterRollEvent<TContext> {
  readonly rolled = false as const;
  readonly forced: ShortCircuitDecision;

  private constructor(
    test: D20Test<TContext>,
    forced: ShortCircuitDecision,
    rng: RandomGenerator,
  ) {
    super(test, rng);
    this.forced = forced;
    Object.freeze(this);
  }

  static {
    createSkippedAfterRollEvent = <TContext>(
      test: D20Test<TContext>,
      forced: ShortCircuitDecision,
      rng: RandomGenerator,
    ) => new SkippedAfterRollEvent(test, forced, rng);
  }

  fail(source?: string): ShortCircuitDecision {
    return createShortCircuitDecision(false, source);
  }

  succeed(source?: string): ShortCircuitDecision {
    return createShortCircuitDecision(true, source);
  }
}

export type AnyAfterRollEvent<TContext = unknown> =
  | RolledAfterRollEvent<TContext>
  | SkippedAfterRollEvent<TContext>;

export let createAfterEvaluateEvent!: <TContext>(
  outcome: ContestOutcome<TContext>,
  rng: RandomGenerator,
) => AfterEvaluateEvent<TContext>;

export class AfterEvaluateEvent<TContext = unknown> {
  readonly outcome: ContestOutcome<TContext>;
  readonly rng: RandomGenerator;

  private constructor(outcome: ContestOutcome<TContext>, rng: RandomGenerator) {
    this.outcome = outcome;
    this.rng = rng;
    Object.freeze(this);
  }

  static {
    createAfterEvaluateEvent = <TContext>(
      outcome: ContestOutcome<TContext>,
      rng: RandomGenerator,
    ) => new AfterEvaluateEvent(outcome, rng);
  }

  roll(test: D20Test<TContext>): D20TestResult<TContext> {
    return rollD20Test(test, this.rng);
  }
}

export let createResolvedEvent!: <TContext>(
  outcome: ResolvedOutcome<TContext>,
) => ResolvedEvent<TContext>;

export class ResolvedEvent<TContext = unknown> {
  readonly outcome: ResolvedOutcome<TContext>;

  private constructor(outcome: ResolvedOutcome<TContext>) {
    this.outcome = outcome;
    Object.freeze(this);
  }

  static {
    createResolvedEvent = <TContext>(outcome: ResolvedOutcome<TContext>) =>
      new ResolvedEvent(outcome);
  }
}
