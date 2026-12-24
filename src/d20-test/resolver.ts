import { SystemRandom, type RandomGenerator } from "../dice/index.js";
import type { D20Test } from "./d20-test.js";
import { D20TestResult } from "./d20-test-result.js";
import { RolledOpposedOutcome, type OpposedOriginFlags } from "./opposed-outcome.js";
import {
  MEET_OR_BEAT_EVALUATOR,
  type TargetOutcomeEvaluator,
} from "./outcome-evaluator.js";
import { rollD20Test } from "./roll-core.js";
import { RolledTargetOutcome } from "./target-outcome.js";
import { assertSafeInteger } from "./validation.js";

const defaultRandom = new SystemRandom();

export interface ResolveOptions {
  readonly rng?: RandomGenerator;
}

export interface ResolveAgainstOptions extends ResolveOptions {
  readonly evaluator?: TargetOutcomeEvaluator;
}

export class D20TestResolver<TContext = unknown> {
  readonly #rng: RandomGenerator;

  constructor(rng: RandomGenerator = defaultRandom) {
    this.#rng = rng;
  }

  async resolve(
    test: D20Test<TContext>,
    options?: ResolveOptions,
  ): Promise<D20TestResult<TContext>> {
    return rollD20Test(test, options?.rng ?? this.#rng);
  }

  async resolveAgainst(
    test: D20Test<TContext>,
    target: number,
    options?: ResolveAgainstOptions,
  ): Promise<RolledTargetOutcome<TContext>> {
    assertSafeInteger(target, "target");
    const result = rollD20Test(test, options?.rng ?? this.#rng);
    const evaluator = options?.evaluator ?? MEET_OR_BEAT_EVALUATOR;
    return new RolledTargetOutcome(test, target, result, evaluator);
  }

  async resolveOpposed(
    initiator: D20Test<TContext> | D20TestResult<TContext>,
    opponent: D20Test<TContext> | D20TestResult<TContext>,
    options?: ResolveOptions,
  ): Promise<RolledOpposedOutcome<TContext>> {
    const rng = options?.rng ?? this.#rng;
    const flags: OpposedOriginFlags = {
      isInitiatorPreRolled: initiator instanceof D20TestResult,
      isOpponentPreRolled: opponent instanceof D20TestResult,
    };
    const initResult =
      initiator instanceof D20TestResult ? initiator : rollD20Test(initiator, rng);
    const oppResult =
      opponent instanceof D20TestResult ? opponent : rollD20Test(opponent, rng);
    return new RolledOpposedOutcome(initResult, oppResult, flags);
  }
}
