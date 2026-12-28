export interface D20SelectionPolicy {
  readonly kind?: string;
  readonly dieCount: number;
  selectSlot(values: readonly number[]): number;
}

function findExtremeSlot(
  values: readonly number[],
  compare: (candidate: number, best: number) => boolean,
): number {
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

  selectSlot(): number {
    return 0;
  }
}

export class HighestDiePolicy implements D20SelectionPolicy {
  readonly kind = "highest" as const;
  readonly dieCount: number;

  constructor(dieCount: number) {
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
    this.dieCount = dieCount;
    Object.freeze(this);
  }

  selectSlot(values: readonly number[]): number {
    return findExtremeSlot(values, (candidate, best) => candidate < best);
  }
}

export const SINGLE_D20_POLICY = new SingleDiePolicy();
