import { assertSafeInteger } from "../internal/validation.js";
import type { D20Test } from "./d20-test.js";
import type { D20TestResult } from "./d20-test-result.js";
import {
  D20TestOutcome,
  createOutcomeOverride,
  type OutcomeOverride,
} from "./outcome.js";

export interface TargetRollSnapshot {
  readonly rawD20: number;
  readonly total: number;
}

export interface TargetOutcomeEvaluator {
  readonly kind?: string;
  evaluate(roll: TargetRollSnapshot, target: number): boolean;
}

export class MeetOrBeatEvaluator implements TargetOutcomeEvaluator {
  readonly kind = "meet-or-beat" as const;

  constructor() {
    Object.freeze(this);
  }

  evaluate(roll: TargetRollSnapshot, target: number): boolean {
    assertSafeInteger(target, "target");
    return roll.total >= target;
  }
}

export const MEET_OR_BEAT_EVALUATOR = new MeetOrBeatEvaluator();

export abstract class TargetTestOutcome<TContext = undefined> extends D20TestOutcome {
  readonly kind = "target" as const;
  readonly test: D20Test<TContext>;
  readonly target: number;
  readonly evaluator: TargetOutcomeEvaluator;

  protected constructor(
    test: D20Test<TContext>,
    target: number,
    evaluator: TargetOutcomeEvaluator,
    override: OutcomeOverride | undefined,
  ) {
    super(override);
    this.test = test;
    this.target = target + 0;
    this.evaluator = evaluator;
  }

  abstract withResult(result: D20TestResult<TContext>): RolledTargetOutcome<TContext>;
  abstract override withOverride(succeeded: boolean, source?: string): TargetTestOutcome<TContext>;
}

export let createRolledTargetOutcome!: <TContext>(
  test: D20Test<TContext>,
  target: number,
  result: D20TestResult<TContext>,
  evaluator: TargetOutcomeEvaluator,
  override?: OutcomeOverride,
) => RolledTargetOutcome<TContext>;

export class RolledTargetOutcome<TContext = undefined> extends TargetTestOutcome<TContext> {
  readonly rolled = true as const;
  readonly result: D20TestResult<TContext>;

  private constructor(
    test: D20Test<TContext>,
    target: number,
    result: D20TestResult<TContext>,
    evaluator: TargetOutcomeEvaluator,
    override?: OutcomeOverride,
  ) {
    super(test, target, evaluator, override);
    this.result = result;
    Object.freeze(this);
  }

  static {
    createRolledTargetOutcome = <TContext>(
      test: D20Test<TContext>,
      target: number,
      result: D20TestResult<TContext>,
      evaluator: TargetOutcomeEvaluator,
      override?: OutcomeOverride,
    ) => new RolledTargetOutcome(test, target, result, evaluator, override);
  }

  get margin(): number {
    return this.result.total - this.target;
  }

  get naturalSucceeded(): boolean {
    return this.evaluator.evaluate(this.result, this.target);
  }

  withResult(result: D20TestResult<TContext>): RolledTargetOutcome<TContext> {
    return new RolledTargetOutcome(this.test, this.target, result, this.evaluator, this.override);
  }

  override withOverride(succeeded: boolean, source?: string): RolledTargetOutcome<TContext> {
    return new RolledTargetOutcome(
      this.test,
      this.target,
      this.result,
      this.evaluator,
      createOutcomeOverride(succeeded, source),
    );
  }
}

export let createSkippedTargetOutcome!: <TContext>(
  test: D20Test<TContext>,
  target: number,
  forced: OutcomeOverride,
  evaluator: TargetOutcomeEvaluator,
  override?: OutcomeOverride,
) => SkippedTargetOutcome<TContext>;

export class SkippedTargetOutcome<TContext = undefined> extends TargetTestOutcome<TContext> {
  readonly rolled = false as const;
  readonly forced: OutcomeOverride;

  private constructor(
    test: D20Test<TContext>,
    target: number,
    forced: OutcomeOverride,
    evaluator: TargetOutcomeEvaluator,
    override?: OutcomeOverride,
  ) {
    super(test, target, evaluator, override);
    this.forced = createOutcomeOverride(forced.succeeded, forced.source);
    Object.freeze(this);
  }

  static {
    createSkippedTargetOutcome = <TContext>(
      test: D20Test<TContext>,
      target: number,
      forced: OutcomeOverride,
      evaluator: TargetOutcomeEvaluator,
      override?: OutcomeOverride,
    ) => new SkippedTargetOutcome(test, target, forced, evaluator, override);
  }

  get naturalSucceeded(): boolean {
    return this.forced.succeeded;
  }

  withResult(result: D20TestResult<TContext>): RolledTargetOutcome<TContext> {
    return createRolledTargetOutcome(this.test, this.target, result, this.evaluator, this.override);
  }

  override withOverride(succeeded: boolean, source?: string): SkippedTargetOutcome<TContext> {
    return new SkippedTargetOutcome(
      this.test,
      this.target,
      this.forced,
      this.evaluator,
      createOutcomeOverride(succeeded, source),
    );
  }
}

export type TargetOutcome<TContext = undefined> =
  | RolledTargetOutcome<TContext>
  | SkippedTargetOutcome<TContext>;
