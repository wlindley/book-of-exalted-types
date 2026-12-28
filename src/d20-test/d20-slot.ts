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

export let createInitialD20Step!: (value: number) => InitialD20Step;

export class InitialD20Step extends D20RollStep {
  readonly kind = "initial" as const;

  private constructor(value: number) {
    super(value);
    Object.freeze(this);
  }

  static {
    createInitialD20Step = (value) => new InitialD20Step(value);
  }
}

export let createRerollD20Step!: (value: number, source?: string) => RerollD20Step;

export class RerollD20Step extends D20RollStep {
  readonly kind = "reroll" as const;

  private constructor(value: number, source?: string) {
    super(value, source);
    Object.freeze(this);
  }

  static {
    createRerollD20Step = (value, source) => new RerollD20Step(value, source);
  }
}

export let createReplacedD20Step!: (value: number, source?: string) => ReplacedD20Step;

export class ReplacedD20Step extends D20RollStep {
  readonly kind = "replaced" as const;

  private constructor(value: number, source?: string) {
    super(value, source);
    Object.freeze(this);
  }

  static {
    createReplacedD20Step = (value, source) => new ReplacedD20Step(value, source);
  }
}

export let createD20RollSlot!: (steps: readonly D20RollStep[]) => D20RollSlot;

export class D20RollSlot {
  readonly steps: readonly D20RollStep[];

  private constructor(steps: readonly D20RollStep[]) {
    this.steps = Object.freeze([...steps]);
    Object.freeze(this);
  }

  static {
    createD20RollSlot = (steps) => new D20RollSlot(steps);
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
  return createD20RollSlot([...slot.steps, step]);
}
