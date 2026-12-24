import { Die, SystemRandom, type RandomGenerator } from "../dice/index.js";
import type { D20RollSlot } from "./d20-slot.js";
import {
  AppliedFlatModifier,
  DiceModifierSpec,
  type AppliedModifier,
} from "./modifiers.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "./validation.js";

const defaultRandom = new SystemRandom();

export interface RollActionOptions {
  readonly rng?: RandomGenerator;
  readonly source?: string;
}

export interface D20TestResultInit<TContext> {
  readonly slots: readonly D20RollSlot[];
  readonly modifiers: readonly AppliedModifier[];
  readonly context: TContext;
}

export class D20TestResult<TContext = undefined> {
  readonly slots: readonly D20RollSlot[];
  readonly modifiers: readonly AppliedModifier[];
  readonly context: TContext;

  constructor(init: D20TestResultInit<TContext>) {
    this.slots = Object.freeze([...init.slots]);
    this.modifiers = Object.freeze([...init.modifiers]);
    this.context = init.context;
    Object.freeze(this);
  }

  get selectedSlotIndex(): number {
    return 0;
  }

  get selectedSlot(): D20RollSlot {
    return this.slots[this.selectedSlotIndex]!;
  }

  get rawD20(): number {
    return this.selectedSlot.value;
  }

  get effectiveD20(): number {
    return this.rawD20;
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
      return new D20TestResult({
        slots: this.slots,
        modifiers: [...this.modifiers, applied],
        context: this.context,
      });
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) return this;
    const applied = new AppliedFlatModifier(sign * countOrModifier, dieOrSource);
    return new D20TestResult({
      slots: this.slots,
      modifiers: [...this.modifiers, applied],
      context: this.context,
    });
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
}
