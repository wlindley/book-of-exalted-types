import { D20, type RandomGenerator } from "../dice/index.js";
import type { D20Test } from "./d20-test.js";
import {
  appendRollStep,
  createD20RollSlot,
  createInitialD20Step,
  createReplacedD20Step,
  createRerollD20Step,
  type D20RollSlot,
} from "./d20-slot.js";
import { createD20TestResult, type D20TestResult } from "./d20-test-result.js";
import { SINGLE_D20_POLICY, type D20SelectionPolicy } from "./selection-policy.js";
import { assertSlotIndex } from "./validation.js";

function rollInitialSlots(policy: D20SelectionPolicy, rng: RandomGenerator): D20RollSlot[] {
  const slots: D20RollSlot[] = [];
  for (let i = 0; i < policy.dieCount; i++) {
    slots.push(createD20RollSlot([createInitialD20Step(D20.roll(rng))]));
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
    const toReroll = new Set(rule.selectSlotsToReroll(values, selectedIndex));
    for (const slotIndex of toReroll) {
      assertSlotIndex(slotIndex, current.length);
    }
    for (const slotIndex of toReroll) {
      current[slotIndex] = appendRollStep(
        current[slotIndex]!,
        createRerollD20Step(D20.roll(rng), rule.source),
      );
    }
  }
  return current;
}

function rollD20Slots<TContext>(
  test: D20Test<TContext>,
  rng: RandomGenerator,
): { readonly slots: readonly D20RollSlot[]; readonly selectionPolicy: D20SelectionPolicy } {
  if (test.fixedD20 !== undefined) {
    const fixedSlot = createD20RollSlot([
      createReplacedD20Step(test.fixedD20.value, test.fixedD20.source),
    ]);
    return { slots: [fixedSlot], selectionPolicy: SINGLE_D20_POLICY };
  }
  const policy = test.selectionPolicy;
  const initialSlots = rollInitialSlots(policy, rng);
  return {
    slots: applyRerollRules(initialSlots, test, policy, rng),
    selectionPolicy: policy,
  };
}

export function rollD20Test<TContext>(
  test: D20Test<TContext>,
  rng: RandomGenerator,
): D20TestResult<TContext> {
  const { slots, selectionPolicy } = rollD20Slots(test, rng);
  const modifiers = test.modifiers.map((spec) => spec.roll(rng));
  return createD20TestResult({
    slots,
    selectionPolicy,
    floor: test.floor,
    modifiers,
    context: test.context,
  });
}
