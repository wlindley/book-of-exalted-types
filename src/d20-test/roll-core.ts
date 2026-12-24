import { D20, type RandomGenerator } from "../dice/index.js";
import { readModifierSpecs, type D20Test } from "./d20-test.js";
import { D20RollSlot, InitialD20Step } from "./d20-slot.js";
import { D20TestResult } from "./d20-test-result.js";

export function rollD20Test<TContext>(
  test: D20Test<TContext>,
  rng: RandomGenerator,
): D20TestResult<TContext> {
  const slot = new D20RollSlot([new InitialD20Step(D20.roll(rng))]);
  const modifiers = readModifierSpecs(test).map((spec) => spec.roll(rng));
  return new D20TestResult({ slots: [slot], modifiers, context: test.context });
}
