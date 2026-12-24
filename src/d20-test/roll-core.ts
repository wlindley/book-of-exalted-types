import { D20, type RandomGenerator } from "../dice/index.js";
import { readModifierSpecs, type D20Test } from "./d20-test.js";
import {
  D20RollSlot,
  InitialD20Step,
  ReplacedD20Step,
  RerollD20Step,
} from "./d20-slot.js";
import { D20TestResult } from "./d20-test-result.js";
import { SINGLE_D20_POLICY, type D20SelectionPolicy } from "./selection-policy.js";
import { assertSlotIndex } from "./validation.js";

function rollInitialSlots(policy: D20SelectionPolicy, rng: RandomGenerator): D20RollSlot[] {
  const slots: D20RollSlot[] = [];
  for (let i = 0; i < policy.dieCount; i++) {
    slots.push(new D20RollSlot([new InitialD20Step(D20.roll(rng))]));
  }
  return slots;
}

function applyRerollRules<TContext>(
  slots: D20RollSlot[],
  test: D20Test<TContext>,
  policy: D20SelectionPolicy,
  rng: RandomGenerator,
): D20RollSlot[] {
  const current = [...slots];
  for (const rule of test.rerollRules) {
    const values = current.map((slot) => slot.value);
    const selectedIndex = policy.selectSlot(values);
    assertSlotIndex(selectedIndex, current.length);
    const toReroll = rule.selectSlotsToReroll(values, selectedIndex);
    for (const slotIndex of toReroll) {
      assertSlotIndex(slotIndex, current.length);
      current[slotIndex] = current[slotIndex]!.withStep(
        new RerollD20Step(D20.roll(rng), rule.source),
      );
    }
  }
  return current;
}

export function rollD20Test<TContext>(
  test: D20Test<TContext>,
  rng: RandomGenerator,
): D20TestResult<TContext> {
  if (test.fixedD20 !== undefined) {
    const fixedSlot = new D20RollSlot([
      new ReplacedD20Step(test.fixedD20.value, test.fixedD20.source),
    ]);
    const modifiers = readModifierSpecs(test).map((spec) => spec.roll(rng));
    return new D20TestResult({
      slots: [fixedSlot],
      selectionPolicy: SINGLE_D20_POLICY,
      floor: test.floor,
      modifiers,
      context: test.context,
    });
  }
  const policy = test.selectionPolicy;
  const initialSlots = rollInitialSlots(policy, rng);
  const finalSlots = applyRerollRules(initialSlots, test, policy, rng);
  const modifiers = readModifierSpecs(test).map((spec) => spec.roll(rng));
  return new D20TestResult({
    slots: finalSlots,
    selectionPolicy: policy,
    floor: test.floor,
    modifiers,
    context: test.context,
  });
}
