import {
  assertIntegerInRange,
  assertSafeIntegerAtLeast,
} from "../internal/validation.js";

export enum ZeroHpRule {
  DEATH_SAVES = "death-saves",
  INSTANT_DEATH = "instant-death",
}

export enum HitPointDamageEffect {
  NONE = "none",
  DAMAGED = "damaged",
  KNOCKED_OUT = "knocked-out",
  DROPPED_TO_ZERO = "dropped-to-zero",
  DAMAGED_AT_ZERO = "damaged-at-zero",
  INSTANT_DEATH = "instant-death",
}

export interface HitPointsInit {
  readonly baseMax: number;
  readonly maxReduction?: number;
  readonly current?: number;
  readonly temporary?: number;
  readonly zeroHpRule?: ZeroHpRule;
}

export interface HitPointsOptions {
  readonly current?: number;
  readonly temporary?: number;
  readonly zeroHpRule?: ZeroHpRule;
}

export interface ReduceMaxOptions {
  readonly minMax?: number;
}

export class HitPoints {
  readonly baseMax: number;
  readonly maxReduction: number;
  readonly current: number;
  readonly temporary: number;
  readonly zeroHpRule: ZeroHpRule;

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
    this.zeroHpRule = init.zeroHpRule ?? ZeroHpRule.DEATH_SAVES;
    Object.freeze(this);
  }

  #with(patch: Partial<HitPointsInit>): HitPoints {
    return new HitPoints({
      baseMax: patch.baseMax ?? this.baseMax,
      maxReduction: patch.maxReduction ?? this.maxReduction,
      current: patch.current ?? this.current,
      temporary: patch.temporary ?? this.temporary,
      zeroHpRule: patch.zeroHpRule ?? this.zeroHpRule,
    });
  }

  get max(): number {
    return this.baseMax - this.maxReduction;
  }

  get bloodied(): boolean {
    return this.current <= Math.floor(this.max / 2);
  }

  reduceMax(amount: number, options?: ReduceMaxOptions): HitPoints {
    assertSafeIntegerAtLeast(amount, 0, "amount");
    const floor = options?.minMax !== undefined ? (assertSafeIntegerAtLeast(options.minMax, 0, "minMax"), Math.min(this.max, options.minMax)) : 0;
    if (amount === 0) return this;
    const nextMax = Math.max(floor, this.max - amount);
    const nextReduction = this.baseMax - nextMax;
    if (nextReduction === this.maxReduction) return this;
    return this.#with({ maxReduction: nextReduction, current: Math.min(this.current, nextMax) });
  }

  restoreMax(amount?: number): HitPoints {
    if (amount !== undefined) assertSafeIntegerAtLeast(amount, 0, "amount");
    if (this.maxReduction === 0 || amount === 0) return this;
    const nextReduction = amount === undefined ? 0 : Math.max(0, this.maxReduction - amount);
    return this.#with({ maxReduction: nextReduction });
  }

  clearTemporary(): HitPoints {
    return this.temporary === 0 ? this : this.#with({ temporary: 0 });
  }
}

export function hitPoints(max: number, options?: HitPointsOptions): HitPoints {
  const init: { baseMax: number; current?: number; temporary?: number; zeroHpRule?: ZeroHpRule } = { baseMax: max };
  if (options?.current !== undefined) init.current = options.current;
  if (options?.temporary !== undefined) init.temporary = options.temporary;
  if (options?.zeroHpRule !== undefined) init.zeroHpRule = options.zeroHpRule;
  return new HitPoints(init);
}
