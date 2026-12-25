import type { RandomGenerator } from "../dice/index.js";
import { assertSafeInteger } from "../internal/validation.js";
import type { D20Test } from "./d20-test.js";
import { D20TestResult, defaultRandom } from "./d20-test-result.js";
import type { OpposedOutcome, TargetOutcome } from "./events.js";
import {
  RolledOpposedOutcome,
  SkippedOpposedOutcome,
  type OpposedOriginFlags,
} from "./opposed-outcome.js";
import {
  MEET_OR_BEAT_EVALUATOR,
  createOutcomeOverride,
  type TargetOutcomeEvaluator,
} from "./outcome-evaluator.js";
import {
  runAfterRoll,
  runBeforeRoll,
  runContestSide,
  runOpposedAfterEvaluate,
  runResolved,
  runTargetAfterEvaluate,
  type D20TestInterceptor,
} from "./pipeline.js";
import { rollD20Test } from "./roll-core.js";
import { RolledTargetOutcome, SkippedTargetOutcome } from "./target-outcome.js";
import { assertValidPriority } from "./validation.js";

export type Unsubscribe = () => void;

export interface ResolveOptions<TContext = unknown> {
  readonly interceptors?: readonly D20TestInterceptor<TContext>[];
  readonly rng?: RandomGenerator;
}

export interface ResolveAgainstOptions<TContext = unknown> extends ResolveOptions<TContext> {
  readonly evaluator?: TargetOutcomeEvaluator;
}

interface RegisteredEntry<TContext> {
  readonly interceptor: D20TestInterceptor<TContext>;
  readonly priority: number;
  readonly order: number;
}

function compareEntries<TContext>(
  left: RegisteredEntry<TContext>,
  right: RegisteredEntry<TContext>,
): number {
  if (right.priority !== left.priority) {
    return right.priority - left.priority;
  }
  return left.order - right.order;
}

export class D20TestResolver<TContext = unknown> {
  readonly #rng: RandomGenerator;
  readonly #entries: RegisteredEntry<TContext>[] = [];
  #nextOrder = 0;

  constructor(rng: RandomGenerator = defaultRandom) {
    this.#rng = rng;
  }

  register(interceptor: D20TestInterceptor<TContext>): Unsubscribe {
    const priority = interceptor.priority ?? 0;
    assertValidPriority(priority);
    const entry: RegisteredEntry<TContext> = {
      interceptor,
      priority,
      order: this.#nextOrder++,
    };
    this.#entries.push(entry);
    return () => {
      const idx = this.#entries.indexOf(entry);
      if (idx !== -1) this.#entries.splice(idx, 1);
    };
  }

  #snapshotInterceptors(
    perCall?: readonly D20TestInterceptor<TContext>[],
  ): readonly D20TestInterceptor<TContext>[] {
    const combined: RegisteredEntry<TContext>[] = [...this.#entries];
    if (perCall !== undefined) {
      let order = this.#nextOrder;
      for (const interceptor of perCall) {
        const priority = interceptor.priority ?? 0;
        assertValidPriority(priority);
        combined.push({ interceptor, priority, order: order++ });
      }
    }
    combined.sort(compareEntries);
    return combined.map((entry) => entry.interceptor);
  }

  async resolve(
    test: D20Test<TContext>,
    options?: ResolveOptions<TContext>,
  ): Promise<D20TestResult<TContext>> {
    const rng = options?.rng ?? this.#rng;
    const interceptors = this.#snapshotInterceptors(options?.interceptors);
    const before = await runBeforeRoll(test, false, interceptors);
    const rolled = rollD20Test(before.test, rng);
    const after = await runAfterRoll(before.test, rolled, undefined, interceptors, rng);
    const finalResult = after.result!;
    await runResolved(finalResult, interceptors);
    return finalResult;
  }

  async resolveAgainst(
    test: D20Test<TContext>,
    target: number,
    options?: ResolveAgainstOptions<TContext>,
  ): Promise<TargetOutcome<TContext>> {
    assertSafeInteger(target, "target");
    const rng = options?.rng ?? this.#rng;
    const evaluator = options?.evaluator ?? MEET_OR_BEAT_EVALUATOR;
    const interceptors = this.#snapshotInterceptors(options?.interceptors);
    const side = await runContestSide(test, interceptors, rng);
    const initial: TargetOutcome<TContext> =
      side.result !== undefined
        ? new RolledTargetOutcome(side.test, target, side.result, evaluator)
        : new SkippedTargetOutcome(
            side.test,
            target,
            createOutcomeOverride(side.forced!.succeeded, side.forced!.source),
            evaluator,
          );
    const outcome = await runTargetAfterEvaluate(initial, interceptors, rng);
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
    const outcome = await runOpposedAfterEvaluate(initial, interceptors, rng);
    await runResolved(outcome, interceptors);
    return outcome;
  }

  async #buildOpposedOutcome(
    initiator: D20Test<TContext> | D20TestResult<TContext>,
    opponent: D20Test<TContext> | D20TestResult<TContext>,
    flags: OpposedOriginFlags,
    interceptors: readonly D20TestInterceptor<TContext>[],
    rng: RandomGenerator,
  ): Promise<OpposedOutcome<TContext>> {
    let initResult: D20TestResult<TContext>;
    if (initiator instanceof D20TestResult) {
      initResult = initiator;
    } else {
      const initSide = await runContestSide(initiator, interceptors, rng);
      if (initSide.result === undefined) {
        const forced = createOutcomeOverride(
          initSide.forced!.succeeded,
          initSide.forced!.source,
        );
        return new SkippedOpposedOutcome(initSide.test, opponent, forced, flags);
      }
      initResult = initSide.result;
    }
    if (opponent instanceof D20TestResult) {
      return new RolledOpposedOutcome(initResult, opponent, flags);
    }
    const oppSide = await runContestSide(opponent, interceptors, rng);
    if (oppSide.result === undefined) {
      const forced = createOutcomeOverride(
        !oppSide.forced!.succeeded,
        oppSide.forced!.source,
      );
      return new SkippedOpposedOutcome(initResult, oppSide.test, forced, flags);
    }
    return new RolledOpposedOutcome(initResult, oppSide.result, flags);
  }
}
