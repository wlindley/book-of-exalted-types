import {
  assertSafeInteger,
  assertSafeIntegerAtLeast,
} from "../internal/validation.js";

const SUB_ONE_CRS: ReadonlySet<number> = new Set([0, 0.125, 0.25, 0.5]);

function bonusFromTier(levelOrCr: number): number {
  return Math.floor((levelOrCr - 1) / 4) + 2;
}

export class ProficiencyBonus {
  readonly value: number;

  constructor(value: number) {
    assertSafeIntegerAtLeast(value, 0, "value");
    this.value = value + 0;
    Object.freeze(this);
  }

  static fromLevel(level: number): ProficiencyBonus {
    assertSafeIntegerAtLeast(level, 1, "level");
    return new ProficiencyBonus(bonusFromTier(level));
  }

  static fromCR(cr: number): ProficiencyBonus {
    if (SUB_ONE_CRS.has(cr)) {
      return new ProficiencyBonus(2);
    }
    assertSafeIntegerAtLeast(cr, 1, "cr");
    return new ProficiencyBonus(bonusFromTier(cr));
  }

  get half(): number {
    return Math.floor(this.value / 2);
  }

  get doubled(): number {
    const result = this.value * 2;
    assertSafeInteger(result, "doubled");
    return result;
  }
}
