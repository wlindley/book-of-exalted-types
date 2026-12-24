import { SystemRandom, type RandomGenerator } from "../dice/index.js";
import type { D20Test } from "./d20-test.js";
import type { D20TestResult } from "./d20-test-result.js";
import { rollD20Test } from "./roll-core.js";

const defaultRandom = new SystemRandom();

export interface ResolveOptions {
  readonly rng?: RandomGenerator;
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
}
