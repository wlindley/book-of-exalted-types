import { D20, Die, SystemRandom, type RandomGenerator } from "../dice/index.js";
import { assertD20Face, assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { D20Floor } from "./d20-test.js";
import {
  appendRollStep,
  createReplacedD20Step,
  createRerollD20Step,
  type D20RollSlot,
} from "./d20-slot.js";
import {
  DiceModifierSpec,
  createAppliedFlatModifier,
  type AppliedModifier,
} from "./modifiers.js";
import type { D20SelectionPolicy } from "./selection-policy.js";
import { assertSlotIndex } from "./validation.js";

export const defaultRandom: RandomGenerator = new SystemRandom();

export interface RollActionOptions {
  readonly rng?: RandomGenerator;
  readonly source?: string;
}

function normalizeRollActionOptions(
  sourceOrOptions?: string | RollActionOptions,
): RollActionOptions | undefined {
  return typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
}

export interface D20TestResultInit<TContext = undefined> {
  readonly slots: readonly D20RollSlot[];
  readonly selectionPolicy: D20SelectionPolicy;
  readonly floor: D20Floor | undefined;
  readonly modifiers: readonly AppliedModifier[];
  readonly context: TContext;
}

export let createD20TestResult!: <TContext>(
  init: D20TestResultInit<TContext>,
) => D20TestResult<TContext>;

export class D20TestResult<TContext = undefined> {
  readonly slots: readonly D20RollSlot[];
  readonly selectionPolicy: D20SelectionPolicy;
  readonly floor: D20Floor | undefined;
  readonly modifiers: readonly AppliedModifier[];
  readonly context: TContext;

  private constructor(init: D20TestResultInit<TContext>) {
    this.slots = Object.freeze([...init.slots]);
    this.selectionPolicy = init.selectionPolicy;
    this.floor = init.floor;
    this.modifiers = Object.freeze([...init.modifiers]);
    this.context = init.context;
    Object.freeze(this);
    void this.selectedSlotIndex;
  }

  static {
    createD20TestResult = <TContext>(init: D20TestResultInit<TContext>) => new D20TestResult(init);
  }

  get selectedSlotIndex(): number {
    const values = this.slots.map((slot) => slot.value);
    const index = this.selectionPolicy.selectSlot(values);
    assertSlotIndex(index, this.slots.length);
    return index + 0;
  }

  get selectedSlot(): D20RollSlot {
    return this.slots[this.selectedSlotIndex]!;
  }

  get rawD20(): number {
    return this.selectedSlot.value;
  }

  get effectiveD20(): number {
    const raw = this.rawD20;
    if (this.floor !== undefined && raw < this.floor.minValue) {
      return this.floor.minValue;
    }
    return raw;
  }

  get isFloorApplied(): boolean {
    return this.floor !== undefined && this.rawD20 < this.floor.minValue;
  }

  get isNatural1(): boolean {
    return this.rawD20 === 1;
  }

  get isNatural20(): boolean {
    return this.rawD20 === 20;
  }

  get modifierTotal(): number {
    let total = 0;
    for (const modifier of this.modifiers) {
      total += modifier.total;
    }
    return total + 0;
  }

  get total(): number {
    return this.effectiveD20 + this.modifierTotal;
  }

  #with(patch: Partial<D20TestResultInit<TContext>>): D20TestResult<TContext> {
    return new D20TestResult({
      slots: this.slots,
      selectionPolicy: this.selectionPolicy,
      floor: this.floor,
      modifiers: this.modifiers,
      context: this.context,
      ...patch,
    });
  }

  #addModifier(
    countOrModifier: number,
    dieOrSource: Die | string | undefined,
    sourceOrOptions: string | RollActionOptions | undefined,
    sign: 1 | -1,
  ): D20TestResult<TContext> {
    if (dieOrSource instanceof Die) {
      assertSafeIntegerAtLeast(countOrModifier, 0, "count");
      if (countOrModifier === 0) return this;
      const options = normalizeRollActionOptions(sourceOrOptions);
      const spec = new DiceModifierSpec(countOrModifier, dieOrSource, sign, options?.source);
      const applied = spec.roll(options?.rng ?? defaultRandom);
      return this.#with({ modifiers: [...this.modifiers, applied] });
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) return this;
    const applied = createAppliedFlatModifier(sign * countOrModifier, dieOrSource);
    return this.#with({ modifiers: [...this.modifiers, applied] });
  }

  plus(modifier: number, source?: string): D20TestResult<TContext>;
  plus(count: number, die: Die, sourceOrOptions?: string | RollActionOptions): D20TestResult<TContext>;
  plus(
    countOrModifier: number,
    dieOrSource?: Die | string,
    sourceOrOptions?: string | RollActionOptions,
  ): D20TestResult<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, sourceOrOptions, 1);
  }

  minus(modifier: number, source?: string): D20TestResult<TContext>;
  minus(count: number, die: Die, sourceOrOptions?: string | RollActionOptions): D20TestResult<TContext>;
  minus(
    countOrModifier: number,
    dieOrSource?: Die | string,
    sourceOrOptions?: string | RollActionOptions,
  ): D20TestResult<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, sourceOrOptions, -1);
  }

  rerollDie(slotIndex: number, sourceOrOptions?: string | RollActionOptions): D20TestResult<TContext> {
    assertSlotIndex(slotIndex, this.slots.length);
    const options = normalizeRollActionOptions(sourceOrOptions);
    const rng = options?.rng ?? defaultRandom;
    const step = createRerollD20Step(D20.roll(rng), options?.source);
    const slots = this.slots.map((slot, index) =>
      index === slotIndex ? appendRollStep(slot, step) : slot,
    );
    return this.#with({ slots });
  }

  replaceDie(slotIndex: number, value: number, source?: string): D20TestResult<TContext> {
    assertSlotIndex(slotIndex, this.slots.length);
    assertD20Face(value, "value");
    const step = createReplacedD20Step(value, source);
    const slots = this.slots.map((slot, index) =>
      index === slotIndex ? appendRollStep(slot, step) : slot,
    );
    return this.#with({ slots });
  }

  rerollAll(sourceOrOptions?: string | RollActionOptions): D20TestResult<TContext> {
    const options = normalizeRollActionOptions(sourceOrOptions);
    const rng = options?.rng ?? defaultRandom;
    const slots = this.slots.map((slot) =>
      appendRollStep(slot, createRerollD20Step(D20.roll(rng), options?.source)),
    );
    return this.#with({ slots });
  }
}
