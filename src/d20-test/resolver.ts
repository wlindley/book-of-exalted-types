import type { RandomGenerator } from "../dice/index.js";
import { InterceptorRegistry } from "../internal/interceptors.js";
import { assertSafeInteger } from "../internal/validation.js";
import type { D20Test } from "./d20-test.js";
import { D20TestResult, defaultRandom } from "./d20-test-result.js";
import type { ContestOutcome } from "./events.js";
import {
  OpposedTestOutcome,
  createRolledOpposedOutcome,
  createSkippedOpposedOutcome,
  type OpposedOriginFlags,
  type OpposedOutcome,
} from "./opposed-outcome.js";
import { createOutcomeOverride } from "./outcome.js";
import {
  runAfterEvaluate,
  runAfterRoll,
  runBeforeRoll,
  runContestSide,
  runResolved,
  type D20TestInterceptor,
  type SkippedSide,
} from "./pipeline.js";
import { rollD20Test } from "./roll-core.js";
import {
  MEET_OR_BEAT_EVALUATOR,
  TargetTestOutcome,
  createRolledTargetOutcome,
  createSkippedTargetOutcome,
  type TargetOutcome,
  type TargetOutcomeEvaluator,
} from "./target-outcome.js";

export type Unsubscribe = () => void;

export interface ResolveOptions<TContext = unknown> {
  readonly interceptors?: readonly D20TestInterceptor<TContext>[];
  readonly rng?: RandomGenerator;
}

export interface ResolveAgainstOptions<TContext = unknown> extends ResolveOptions<TContext> {
  readonly evaluator?: TargetOutcomeEvaluator;
}

type OpposedSideOutcome<TContext> =
  | { readonly rolled: true; readonly result: D20TestResult<TContext> }
  | SkippedSide<TContext>;

function isTargetOutcome<TContext>(
  outcome: ContestOutcome<TContext>,
): outcome is TargetOutcome<TContext> {
  return outcome instanceof TargetTestOutcome;
}

function isOpposedOutcome<TContext>(
  outcome: ContestOutcome<TContext>,
): outcome is OpposedOutcome<TContext> {
  return outcome instanceof OpposedTestOutcome;
}

export class D20TestResolver<TContext = unknown> {
  readonly #rng: RandomGenerator;
  readonly #registry = new InterceptorRegistry<D20TestInterceptor<TContext>>();

  constructor(rng: RandomGenerator = defaultRandom) {
    this.#rng = rng;
  }

  register(interceptor: D20TestInterceptor<TContext>): Unsubscribe {
    return this.#registry.register(interceptor);
  }

  #snapshotInterceptors(
    perCall?: readonly D20TestInterceptor<TContext>[],
  ): readonly D20TestInterceptor<TContext>[] {
    return this.#registry.snapshot(perCall);
  }

  async resolve(
    test: D20Test<TContext>,
    options?: ResolveOptions<TContext>,
  ): Promise<D20TestResult<TContext>> {
    const rng = options?.rng ?? this.#rng;
    const interceptors = this.#snapshotInterceptors(options?.interceptors);
    const before = await runBeforeRoll(test, false, interceptors);
    if (before.test.forcedOutcome !== undefined) {
      throw new TypeError("Cannot short-circuit a standalone D20Test");
    }
    const rolled = rollD20Test(before.test, rng);
    const after = await runAfterRoll(
      { rolled: true, test: before.test, result: rolled },
      interceptors,
      rng,
    );
    await runResolved(after.result, interceptors);
    return after.result;
  }

  async resolveAgainst(
    test: D20Test<TContext>,
    target: number,
    options?: ResolveAgainstOptions<TContext>,
  ): Promise<TargetOutcome<TContext>> {
    assertSafeInteger(target, "target");
    const rng = options?.rng ?? this.#rng;
    const interceptors = this.#snapshotInterceptors(options?.interceptors);
    const side = await runContestSide(test, interceptors, rng);
    const evaluator = options?.evaluator ?? side.test.evaluator ?? MEET_OR_BEAT_EVALUATOR;
    const initial: TargetOutcome<TContext> = side.rolled
      ? createRolledTargetOutcome(side.test, target, side.result, evaluator)
      : createSkippedTargetOutcome(side.test, target, side.forced, evaluator);
    const outcome = await runAfterEvaluate(
      initial,
      isTargetOutcome,
      "a TargetTestOutcome",
      interceptors,
      rng,
    );
    await runResolved(outcome, interceptors);
    return outcome;
  }

  async resolveOpposed(
    initiator: D20Test<TContext> | D20TestResult<TContext>,
    opponent: D20Test<TContext> | D20TestResult<TContext>,
    options?: ResolveOptions<TContext>,
  ): Promise<OpposedOutcome<TContext>> {
    const rng = options?.rng ?? this.#rng;
    const interceptors = this.#snapshotInterceptors(options?.interceptors);
    const flags: OpposedOriginFlags = {
      isInitiatorPreRolled: initiator instanceof D20TestResult,
      isOpponentPreRolled: opponent instanceof D20TestResult,
    };
    const initial = await this.#buildOpposedOutcome(
      initiator,
      opponent,
      flags,
      interceptors,
      rng,
    );
    const outcome = await runAfterEvaluate(
      initial,
      isOpposedOutcome,
      "an OpposedTestOutcome",
      interceptors,
      rng,
    );
    await runResolved(outcome, interceptors);
    return outcome;
  }

  async #resolveOpposedSide(
    side: D20Test<TContext> | D20TestResult<TContext>,
    interceptors: readonly D20TestInterceptor<TContext>[],
    rng: RandomGenerator,
  ): Promise<OpposedSideOutcome<TContext>> {
    if (side instanceof D20TestResult) {
      return { rolled: true, result: side };
    }
    return runContestSide(side, interceptors, rng);
  }

  async #buildOpposedOutcome(
    initiator: D20Test<TContext> | D20TestResult<TContext>,
    opponent: D20Test<TContext> | D20TestResult<TContext>,
    flags: OpposedOriginFlags,
    interceptors: readonly D20TestInterceptor<TContext>[],
    rng: RandomGenerator,
  ): Promise<OpposedOutcome<TContext>> {
    const initSide = await this.#resolveOpposedSide(initiator, interceptors, rng);
    if (!initSide.rolled) {
      return createSkippedOpposedOutcome(initSide.test, opponent, initSide.forced, flags);
    }
    const oppSide = await this.#resolveOpposedSide(opponent, interceptors, rng);
    if (!oppSide.rolled) {
      const forced = createOutcomeOverride(!oppSide.forced.succeeded, oppSide.forced.source);
      return createSkippedOpposedOutcome(initSide.result, oppSide.test, forced, flags);
    }
    return createRolledOpposedOutcome(initSide.result, oppSide.result, flags);
  }
}
