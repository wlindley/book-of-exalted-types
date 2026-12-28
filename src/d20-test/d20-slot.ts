export abstract class D20RollStep {
  abstract readonly kind: "initial" | "reroll" | "replaced";
  readonly value: number;
  readonly source?: string;

  protected constructor(value: number, source?: string) {
    this.value = value;
    if (source !== undefined) {
      this.source = source;
    }
  }
}

export class InitialD20Step extends D20RollStep {
  readonly kind = "initial" as const;

  constructor(value: number) {
    super(value);
    Object.freeze(this);
  }
}

export class RerollD20Step extends D20RollStep {
  readonly kind = "reroll" as const;

  constructor(value: number, source?: string) {
    super(value, source);
    Object.freeze(this);
  }
}

export class ReplacedD20Step extends D20RollStep {
  readonly kind = "replaced" as const;

  constructor(value: number, source?: string) {
    super(value, source);
    Object.freeze(this);
  }
}

export class D20RollSlot {
  readonly steps: readonly D20RollStep[];

  constructor(steps: readonly D20RollStep[]) {
    if (steps.length === 0) {
      throw new RangeError("steps must contain at least one D20RollStep");
    }
    this.steps = Object.freeze([...steps]);
    Object.freeze(this);
  }

  get initialValue(): number {
    return this.steps[0]!.value;
  }

  get value(): number {
    return this.steps[this.steps.length - 1]!.value;
  }

  get wasRerolled(): boolean {
    return this.steps.some((step) => step instanceof RerollD20Step);
  }

  get wasReplaced(): boolean {
    return this.steps.some((step) => step instanceof ReplacedD20Step);
  }
}

export function appendRollStep(slot: D20RollSlot, step: D20RollStep): D20RollSlot {
  return new D20RollSlot([...slot.steps, step]);
}
