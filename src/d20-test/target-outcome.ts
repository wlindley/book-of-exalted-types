import type { D20Test } from "./d20-test.js";
import type { D20TestResult } from "./d20-test-result.js";
import {
  D20TestOutcome,
  MEET_OR_BEAT_EVALUATOR,
  createOutcomeOverride,
  type OutcomeOverride,
  type TargetOutcomeEvaluator,
} from "./outcome-evaluator.js";
import { assertSafeInteger } from "./validation.js";

export abstract class TargetTestOutcome<TContext = undefined> extends D20TestOutcome {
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
    assertSafeInteger(target, "target");
    this.test = test;
    this.target = target;
    this.evaluator = evaluator;
  }

  abstract withResult(result: D20TestResult<TContext>): RolledTargetOutcome<TContext>;
  abstract override withOverride(succeeded: boolean, source?: string): TargetTestOutcome<TContext>;
}

export class RolledTargetOutcome<TContext = undefined> extends TargetTestOutcome<TContext> {
  readonly rolled = true as const;
  readonly result: D20TestResult<TContext>;

  constructor(
    test: D20Test<TContext>,
    target: number,
    result: D20TestResult<TContext>,
    evaluator: TargetOutcomeEvaluator = MEET_OR_BEAT_EVALUATOR,
    override?: OutcomeOverride,
  ) {
    super(test, target, evaluator, override);
    this.result = result;
    Object.freeze(this);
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

export class SkippedTargetOutcome<TContext = undefined> extends TargetTestOutcome<TContext> {
  readonly rolled = false as const;
  readonly forced: OutcomeOverride;

  constructor(
    test: D20Test<TContext>,
    target: number,
    forced: OutcomeOverride,
    evaluator: TargetOutcomeEvaluator = MEET_OR_BEAT_EVALUATOR,
    override?: OutcomeOverride,
  ) {
    super(test, target, evaluator, override);
    this.forced = createOutcomeOverride(forced.succeeded, forced.source);
    Object.freeze(this);
  }

  get naturalSucceeded(): boolean {
    return this.forced.succeeded;
  }

  get source(): string | undefined {
    return this.forced.source;
  }

  withResult(result: D20TestResult<TContext>): RolledTargetOutcome<TContext> {
    return new RolledTargetOutcome(this.test, this.target, result, this.evaluator, this.override);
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
