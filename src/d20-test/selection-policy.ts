import { assertArray, assertSafeIntegerAtLeast } from "../internal/validation.js";

export interface D20SelectionPolicy {
  readonly kind?: string;
  readonly dieCount: number;
  selectSlot(values: readonly number[]): number;
}

function assertRollValues(values: readonly number[]): void {
  assertArray(values, "values");
  if (values.length === 0) {
    throw new RangeError("values must contain at least one roll value");
  }
}

function findExtremeSlot(
  values: readonly number[],
  compare: (candidate: number, best: number) => boolean,
): number {
  assertRollValues(values);
  let bestIndex = 0;
  let bestValue = values[0]!;
  for (let i = 1; i < values.length; i++) {
    const candidate = values[i]!;
    if (compare(candidate, bestValue)) {
      bestIndex = i;
      bestValue = candidate;
    }
  }
  return bestIndex;
}

export class SingleDiePolicy implements D20SelectionPolicy {
  readonly kind = "single" as const;
  readonly dieCount = 1;

  constructor() {
    Object.freeze(this);
  }

  selectSlot(values: readonly number[]): number {
    assertRollValues(values);
    return 0;
  }
}

export class HighestDiePolicy implements D20SelectionPolicy {
  readonly kind = "highest" as const;
  readonly dieCount: number;

  constructor(dieCount: number) {
    assertSafeIntegerAtLeast(dieCount, 1, "dieCount");
    this.dieCount = dieCount;
    Object.freeze(this);
  }

  selectSlot(values: readonly number[]): number {
    return findExtremeSlot(values, (candidate, best) => candidate > best);
  }
}

export class LowestDiePolicy implements D20SelectionPolicy {
  readonly kind = "lowest" as const;
  readonly dieCount: number;

  constructor(dieCount: number) {
    assertSafeIntegerAtLeast(dieCount, 1, "dieCount");
    this.dieCount = dieCount;
    Object.freeze(this);
  }

  selectSlot(values: readonly number[]): number {
    return findExtremeSlot(values, (candidate, best) => candidate < best);
  }
}

export const SINGLE_D20_POLICY = new SingleDiePolicy();
