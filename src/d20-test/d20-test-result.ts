import {
  D20,
  Die,
  SystemRandom,
  type RandomGenerator,
} from "../dice/index.js";
import type { D20Floor } from "./d20-test.js";
import {
  D20RollSlot,
  ReplacedD20Step,
  RerollD20Step,
} from "./d20-slot.js";
import {
  AppliedFlatModifier,
  DiceModifierSpec,
  type AppliedModifier,
} from "./modifiers.js";
import type { D20SelectionPolicy } from "./selection-policy.js";
import {
  assertExactLength,
  assertSafeInteger,
  assertSafeIntegerAtLeast,
  assertSlotIndex,
} from "./validation.js";

const defaultRandom = new SystemRandom();

export interface RollActionOptions {
  readonly rng?: RandomGenerator;
  readonly source?: string;
}

export interface D20TestResultInit<TContext> {
  readonly slots: readonly D20RollSlot[];
  readonly selectionPolicy: D20SelectionPolicy;
  readonly floor: D20Floor | undefined;
  readonly modifiers: readonly AppliedModifier[];
  readonly context: TContext;
}

export class D20TestResult<TContext = undefined> {
  readonly slots: readonly D20RollSlot[];
  readonly selectionPolicy: D20SelectionPolicy;
  readonly floor: D20Floor | undefined;
  readonly modifiers: readonly AppliedModifier[];
  readonly context: TContext;

  constructor(init: D20TestResultInit<TContext>) {
    assertExactLength(init.slots, init.selectionPolicy.dieCount, "slots");
    this.slots = Object.freeze([...init.slots]);
    this.selectionPolicy = init.selectionPolicy;
    this.floor = init.floor;
    this.modifiers = Object.freeze([...init.modifiers]);
    this.context = init.context;
    Object.freeze(this);
  }

  get selectedSlotIndex(): number {
    const values = this.slots.map((slot) => slot.value);
    const index = this.selectionPolicy.selectSlot(values);
    assertSlotIndex(index, this.slots.length);
    return index;
  }

  get selectedSlot(): D20RollSlot {
    return this.slots[this.selectedSlotIndex]!;
  }

  get rawD20(): number {
    return this.selectedSlot.value;
  }

  get effectiveD20(): number {
    if (this.floor !== undefined && this.rawD20 < this.floor.minValue) {
      return this.floor.minValue;
    }
    return this.rawD20;
  }

  get isFloorApplied(): boolean {
    return this.effectiveD20 > this.rawD20;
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
    options: RollActionOptions | undefined,
    sign: 1 | -1,
  ): D20TestResult<TContext> {
    if (dieOrSource instanceof Die) {
      assertSafeIntegerAtLeast(countOrModifier, 0, "count");
      if (countOrModifier === 0) return this;
      const spec = new DiceModifierSpec(countOrModifier, dieOrSource, sign, options?.source);
      const applied = spec.roll(options?.rng ?? defaultRandom);
      return this.#with({ modifiers: [...this.modifiers, applied] });
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) return this;
    const applied = new AppliedFlatModifier(sign * countOrModifier, dieOrSource);
    return this.#with({ modifiers: [...this.modifiers, applied] });
  }

  plus(modifier: number, source?: string): D20TestResult<TContext>;
  plus(count: number, die: Die, options?: RollActionOptions): D20TestResult<TContext>;
  plus(
    countOrModifier: number,
    dieOrSource?: Die | string,
    options?: RollActionOptions,
  ): D20TestResult<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, options, 1);
  }

  minus(modifier: number, source?: string): D20TestResult<TContext>;
  minus(count: number, die: Die, options?: RollActionOptions): D20TestResult<TContext>;
  minus(
    countOrModifier: number,
    dieOrSource?: Die | string,
    options?: RollActionOptions,
  ): D20TestResult<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, options, -1);
  }

  rerollDie(slotIndex: number, options?: RollActionOptions): D20TestResult<TContext> {
    assertSlotIndex(slotIndex, this.slots.length);
    const rng = options?.rng ?? defaultRandom;
    const step = new RerollD20Step(D20.roll(rng), options?.source);
    const slots = this.slots.map((slot, index) =>
      index === slotIndex ? slot.withStep(step) : slot,
    );
    return this.#with({ slots });
  }

  replaceDie(slotIndex: number, value: number, source?: string): D20TestResult<TContext> {
    assertSlotIndex(slotIndex, this.slots.length);
    const step = new ReplacedD20Step(value, source);
    const slots = this.slots.map((slot, index) =>
      index === slotIndex ? slot.withStep(step) : slot,
    );
    return this.#with({ slots });
  }

  rerollAll(options?: RollActionOptions): D20TestResult<TContext> {
    const rng = options?.rng ?? defaultRandom;
    const slots = this.slots.map((slot) =>
      slot.withStep(new RerollD20Step(D20.roll(rng), options?.source)),
    );
    return this.#with({ slots });
  }
}
