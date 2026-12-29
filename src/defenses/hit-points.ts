import {
  assertIntegerInRange,
  assertSafeIntegerAtLeast,
} from "../internal/validation.js";

export enum HitPointDamageEffect {
  NONE = "none",
  DAMAGED = "damaged",
  DROPPED_TO_ZERO = "dropped-to-zero",
}

export interface HitPointsInit {
  readonly baseMax: number;
  readonly maxReduction?: number;
  readonly current?: number;
  readonly temporary?: number;
}

export interface HitPointsOptions {
  readonly current?: number;
  readonly temporary?: number;
}

export class HitPoints {
  readonly baseMax: number;
  readonly maxReduction: number;
  readonly current: number;
  readonly temporary: number;

  constructor(init: HitPointsInit) {
    assertSafeIntegerAtLeast(init.baseMax, 1, "baseMax");
    const maxReduction = (init.maxReduction ?? 0) + 0;
    assertIntegerInRange(maxReduction, 0, init.baseMax, "maxReduction");
    const effectiveMax = init.baseMax - maxReduction;
    const current = (init.current ?? effectiveMax) + 0;
    assertIntegerInRange(current, 0, effectiveMax, "current");
    const temporary = (init.temporary ?? 0) + 0;
    assertSafeIntegerAtLeast(temporary, 0, "temporary");
    this.baseMax = init.baseMax;
    this.maxReduction = maxReduction;
    this.current = current;
    this.temporary = temporary;
    Object.freeze(this);
  }

  get max(): number {
    return this.baseMax - this.maxReduction;
  }

  get bloodied(): boolean {
    return this.current <= Math.floor(this.max / 2);
  }
}

export function hitPoints(max: number, options?: HitPointsOptions): HitPoints {
  const init: { baseMax: number; current?: number; temporary?: number } = { baseMax: max };
  if (options?.current !== undefined) init.current = options.current;
  if (options?.temporary !== undefined) init.temporary = options.temporary;
  return new HitPoints(init);
}
