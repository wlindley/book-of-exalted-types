import type { D20RollSlot } from "./d20-slot.js";

export interface D20TestResultInit<TContext> {
  readonly slots: readonly D20RollSlot[];
  readonly context: TContext;
}

export class D20TestResult<TContext = undefined> {
  readonly slots: readonly D20RollSlot[];
  readonly context: TContext;

  constructor(init: D20TestResultInit<TContext>) {
    this.slots = Object.freeze([...init.slots]);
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

  get total(): number {
    return this.effectiveD20;
  }
}
