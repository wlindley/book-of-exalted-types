import type { RandomGenerator } from "../dice/index.js";
import { D20Test } from "./d20-test.js";
import { D20TestResult } from "./d20-test-result.js";
import {
  AfterEvaluateEvent,
  BeforeRollEvent,
  ContestBeforeRollEvent,
  ResolvedEvent,
  RolledAfterRollEvent,
  ShortCircuitDecision,
  SkippedAfterRollEvent,
  type AnyAfterRollEvent,
  type ContestOutcome,
  type OpposedOutcome,
  type ResolvedOutcome,
  type TargetOutcome,
} from "./events.js";
import { OpposedTestOutcome } from "./opposed-outcome.js";
import { rollD20Test } from "./roll-core.js";
import { TargetTestOutcome } from "./target-outcome.js";

type MaybePromise<T> = T | Promise<T>;

export type BeforeRollReturn<TContext> = D20Test<TContext> | ShortCircuitDecision | void;
export type AfterRollReturn<TContext> = D20TestResult<TContext> | ShortCircuitDecision | void;
export type AfterEvaluateReturn<TContext> = ContestOutcome<TContext> | void;

export interface D20TestInterceptor<TContext = unknown> {
  readonly priority?: number;
  beforeRoll?(event: BeforeRollEvent<TContext>): MaybePromise<BeforeRollReturn<TContext>>;
  afterRoll?(event: AnyAfterRollEvent<TContext>): MaybePromise<AfterRollReturn<TContext>>;
  afterEvaluate?(
    event: AfterEvaluateEvent<TContext>,
  ): MaybePromise<AfterEvaluateReturn<TContext>>;
  resolved?(event: ResolvedEvent<TContext>): MaybePromise<void>;
}

export interface ContestSideOutcome<TContext> {
  readonly test: D20Test<TContext>;
  readonly result: D20TestResult<TContext> | undefined;
  readonly forced: ShortCircuitDecision | undefined;
}

export async function runBeforeRoll<TContext>(
  test: D20Test<TContext>,
  canShortCircuit: boolean,
  interceptors: readonly D20TestInterceptor<TContext>[],
): Promise<{ test: D20Test<TContext>; forced: ShortCircuitDecision | undefined }> {
  let current = test;
  for (const interceptor of interceptors) {
    if (interceptor.beforeRoll === undefined) continue;
    const event = canShortCircuit
      ? new ContestBeforeRollEvent(current)
      : new BeforeRollEvent(current);
    const next = await interceptor.beforeRoll(event);
    if (next instanceof ShortCircuitDecision) {
      if (!canShortCircuit) {
        throw new TypeError("Cannot short-circuit a standalone D20Test");
      }
      return { test: current, forced: next };
    }
    if (next instanceof D20Test) {
      current = next;
    }
  }
  return { test: current, forced: undefined };
}

export async function runAfterRoll<TContext>(
  test: D20Test<TContext>,
  initialResult: D20TestResult<TContext> | undefined,
  initialForced: ShortCircuitDecision | undefined,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<ContestSideOutcome<TContext>> {
  let result = initialResult;
  let forced = initialForced;
  for (const interceptor of interceptors) {
    if (interceptor.afterRoll === undefined) continue;
    const event =
      result !== undefined
        ? new RolledAfterRollEvent(test, result, rng)
        : new SkippedAfterRollEvent(test, forced!, rng);
    const next = await interceptor.afterRoll(event);
    if (next instanceof D20TestResult) {
      result = next;
      forced = undefined;
    } else if (next instanceof ShortCircuitDecision && result === undefined) {
      forced = next;
    }
  }
  return { test, result, forced };
}

export async function runContestSide<TContext>(
  test: D20Test<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<ContestSideOutcome<TContext>> {
  const before = await runBeforeRoll(test, true, interceptors);
  const rolled =
    before.forced === undefined ? rollD20Test(before.test, rng) : undefined;
  return runAfterRoll(before.test, rolled, before.forced, interceptors, rng);
}

export async function runTargetAfterEvaluate<TContext>(
  initial: TargetOutcome<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<TargetOutcome<TContext>> {
  let outcome = initial;
  for (const interceptor of interceptors) {
    if (interceptor.afterEvaluate === undefined) continue;
    const next = await interceptor.afterEvaluate(new AfterEvaluateEvent(outcome, rng));
    if (next !== undefined) {
      if (!(next instanceof TargetTestOutcome)) {
        throw new TypeError("afterEvaluate must return a TargetTestOutcome");
      }
      outcome = next;
    }
  }
  return outcome;
}

export async function runOpposedAfterEvaluate<TContext>(
  initial: OpposedOutcome<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<OpposedOutcome<TContext>> {
  let outcome = initial;
  for (const interceptor of interceptors) {
    if (interceptor.afterEvaluate === undefined) continue;
    const next = await interceptor.afterEvaluate(new AfterEvaluateEvent(outcome, rng));
    if (next !== undefined) {
      if (!(next instanceof OpposedTestOutcome)) {
        throw new TypeError("afterEvaluate must return an OpposedTestOutcome");
      }
      outcome = next;
    }
  }
  return outcome;
}

export async function runResolved<TContext>(
  outcome: ResolvedOutcome<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
): Promise<void> {
  const event = new ResolvedEvent(outcome);
  for (const interceptor of interceptors) {
    if (interceptor.resolved !== undefined) {
      await interceptor.resolved(event);
    }
  }
}
