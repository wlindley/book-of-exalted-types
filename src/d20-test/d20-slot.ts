export abstract class D20RollStep {
  readonly value: number;

  protected constructor(value: number) {
    this.value = value;
  }
}

export class InitialD20Step extends D20RollStep {
  constructor(value: number) {
    super(value);
    Object.freeze(this);
  }
}

export class D20RollSlot {
  readonly steps: readonly D20RollStep[];

  constructor(steps: readonly D20RollStep[]) {
    this.steps = Object.freeze([...steps]);
    Object.freeze(this);
  }

  get initialValue(): number {
    return this.steps[0]!.value;
  }

  get value(): number {
    return this.steps[this.steps.length - 1]!.value;
  }
}
