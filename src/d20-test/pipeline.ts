import type { RandomGenerator } from "../dice/index.js";
import { D20Test } from "./d20-test.js";
import { D20TestResult } from "./d20-test-result.js";
import {
  ShortCircuitDecision,
  createAfterEvaluateEvent,
  createContestBeforeRollEvent,
  createResolvedEvent,
  createRolledAfterRollEvent,
  createSkippedAfterRollEvent,
  createStandaloneBeforeRollEvent,
  type AfterEvaluateEvent,
  type AnyAfterRollEvent,
  type AnyBeforeRollEvent,
  type ContestOutcome,
  type ResolvedEvent,
  type ResolvedOutcome,
} from "./events.js";
import { rollD20Test } from "./roll-core.js";

type MaybePromise<T> = T | Promise<T>;

export type BeforeRollReturn<TContext = unknown> =
  | D20Test<TContext>
  | ShortCircuitDecision
  | void;
export type AfterRollReturn<TContext = unknown> =
  | D20TestResult<TContext>
  | ShortCircuitDecision
  | void;
export type AfterEvaluateReturn<TContext = unknown> = ContestOutcome<TContext> | void;

export interface D20TestInterceptor<TContext = unknown> {
  readonly priority?: number;
  beforeRoll?(event: AnyBeforeRollEvent<TContext>): MaybePromise<BeforeRollReturn<TContext>>;
  afterRoll?(event: AnyAfterRollEvent<TContext>): MaybePromise<AfterRollReturn<TContext>>;
  afterEvaluate?(
    event: AfterEvaluateEvent<TContext>,
  ): MaybePromise<AfterEvaluateReturn<TContext>>;
  resolved?(event: ResolvedEvent<TContext>): MaybePromise<void>;
}

export interface RolledSide<TContext> {
  readonly rolled: true;
  readonly test: D20Test<TContext>;
  readonly result: D20TestResult<TContext>;
}

export interface SkippedSide<TContext> {
  readonly rolled: false;
  readonly test: D20Test<TContext>;
  readonly forced: ShortCircuitDecision;
}

export type SideResolution<TContext> = RolledSide<TContext> | SkippedSide<TContext>;

export async function runBeforeRoll<TContext>(
  test: D20Test<TContext>,
  canShortCircuit: boolean,
  interceptors: readonly D20TestInterceptor<TContext>[],
): Promise<{ test: D20Test<TContext>; forced: ShortCircuitDecision | undefined }> {
  let current = test;
  for (const interceptor of interceptors) {
    if (interceptor.beforeRoll === undefined) continue;
    const event = canShortCircuit
      ? createContestBeforeRollEvent(current)
      : createStandaloneBeforeRollEvent(current);
    const next = await interceptor.beforeRoll(event);
    if (next === undefined) continue;
    if (next instanceof ShortCircuitDecision) {
      if (!canShortCircuit) {
        throw new TypeError("Cannot short-circuit a standalone D20Test");
      }
      return { test: current, forced: next };
    }
    if (next instanceof D20Test) {
      current = next;
      continue;
    }
    throw new TypeError("beforeRoll must return a D20Test, ShortCircuitDecision, or undefined");
  }
  return { test: current, forced: undefined };
}

export async function runAfterRoll<TContext>(
  initial: RolledSide<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<RolledSide<TContext>>;
export async function runAfterRoll<TContext>(
  initial: SideResolution<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<SideResolution<TContext>>;
export async function runAfterRoll<TContext>(
  initial: SideResolution<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<SideResolution<TContext>> {
  let current = initial;
  for (const interceptor of interceptors) {
    if (interceptor.afterRoll === undefined) continue;
    const event = current.rolled
      ? createRolledAfterRollEvent(current.test, current.result, rng)
      : createSkippedAfterRollEvent(current.test, current.forced, rng);
    const next = await interceptor.afterRoll(event);
    if (next === undefined) continue;
    if (next instanceof D20TestResult) {
      current = { rolled: true, test: current.test, result: next };
    } else if (next instanceof ShortCircuitDecision) {
      if (current.rolled) {
        throw new TypeError("Cannot short-circuit a rolled D20Test in afterRoll");
      }
      current = { rolled: false, test: current.test, forced: next };
    } else {
      throw new TypeError(
        "afterRoll must return a D20TestResult, ShortCircuitDecision, or undefined",
      );
    }
  }
  return current;
}

export async function runContestSide<TContext>(
  test: D20Test<TContext>,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<SideResolution<TContext>> {
  const before = await runBeforeRoll(test, true, interceptors);
  const initial: SideResolution<TContext> =
    before.forced === undefined
      ? { rolled: true, test: before.test, result: rollD20Test(before.test, rng) }
      : { rolled: false, test: before.test, forced: before.forced };
  return runAfterRoll(initial, interceptors, rng);
}

export async function runAfterEvaluate<
  TContext,
  TOutcome extends ContestOutcome<TContext>,
>(
  initial: TOutcome,
  isExpected: (outcome: ContestOutcome<TContext>) => outcome is TOutcome,
  expectedName: string,
  interceptors: readonly D20TestInterceptor<TContext>[],
  rng: RandomGenerator,
): Promise<TOutcome> {
  let outcome = initial;
  for (const interceptor of interceptors) {
    if (interceptor.afterEvaluate === undefined) continue;
    const next = await interceptor.afterEvaluate(createAfterEvaluateEvent(outcome, rng));
    if (next !== undefined) {
      if (!isExpected(next)) {
        throw new TypeError(`afterEvaluate must return ${expectedName}`);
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
  const event = createResolvedEvent(outcome);
  for (const interceptor of interceptors) {
    if (interceptor.resolved !== undefined) {
      await interceptor.resolved(event);
    }
  }
}
