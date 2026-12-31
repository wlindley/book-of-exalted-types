import { assertSafeIntegerAtLeast } from "../internal/validation.js";

export interface SpeedInit {
  readonly walk?: number;
  readonly burrow?: number;
  readonly climb?: number;
  readonly fly?: number;
  readonly swim?: number;
  readonly hover?: boolean;
}

export interface FlySpeedOptions {
  readonly hover?: boolean;
}

export interface EffectiveSpeedOptions {
  readonly reduction?: number;
  readonly zero?: boolean;
}

export interface EffectiveSpeed {
  readonly walk: number;
  readonly burrow: number;
  readonly climb: number;
  readonly fly: number;
  readonly swim: number;
  readonly hover: boolean;
}

function normalizeSpeed(value: number | undefined, label: string): number {
  const feet = value ?? 0;
  assertSafeIntegerAtLeast(feet, 0, label);
  return feet + 0;
}

function reduceSpeed(feet: number, reduction: number): number {
  return feet === 0 ? 0 : Math.max(0, feet - reduction);
}

export class Speed {
  readonly walk: number;
  readonly burrow: number;
  readonly climb: number;
  readonly fly: number;
  readonly swim: number;
  readonly hover: boolean;

  constructor(init: SpeedInit = {}) {
    this.walk = normalizeSpeed(init.walk, "walk");
    this.burrow = normalizeSpeed(init.burrow, "burrow");
    this.climb = normalizeSpeed(init.climb, "climb");
    this.fly = normalizeSpeed(init.fly, "fly");
    this.swim = normalizeSpeed(init.swim, "swim");
    this.hover = init.hover ?? false;
    if (this.hover && this.fly === 0) {
      throw new RangeError("hover requires a positive fly speed");
    }
    Object.freeze(this);
  }

  #with(patch: SpeedInit): Speed {
    return new Speed({
      walk: patch.walk ?? this.walk,
      burrow: patch.burrow ?? this.burrow,
      climb: patch.climb ?? this.climb,
      fly: patch.fly ?? this.fly,
      swim: patch.swim ?? this.swim,
      hover: patch.hover ?? this.hover,
    });
  }

  withWalk(feet: number): Speed {
    const next = normalizeSpeed(feet, "walk");
    return next === this.walk ? this : this.#with({ walk: next });
  }

  withBurrow(feet: number): Speed {
    const next = normalizeSpeed(feet, "burrow");
    return next === this.burrow ? this : this.#with({ burrow: next });
  }

  withClimb(feet: number): Speed {
    const next = normalizeSpeed(feet, "climb");
    return next === this.climb ? this : this.#with({ climb: next });
  }

  withFly(feet: number, options?: FlySpeedOptions): Speed {
    const next = normalizeSpeed(feet, "fly");
    const hover = options?.hover !== undefined ? options.hover : next === 0 ? false : this.hover;
    return next === this.fly && hover === this.hover ? this : this.#with({ fly: next, hover });
  }

  withSwim(feet: number): Speed {
    const next = normalizeSpeed(feet, "swim");
    return next === this.swim ? this : this.#with({ swim: next });
  }

  effective(options?: EffectiveSpeedOptions): EffectiveSpeed {
    const reduction = normalizeSpeed(options?.reduction, "reduction");
    if (options?.zero === true) {
      return Object.freeze({ walk: 0, burrow: 0, climb: 0, fly: 0, swim: 0, hover: this.hover });
    }
    return Object.freeze({
      walk: reduceSpeed(this.walk, reduction),
      burrow: reduceSpeed(this.burrow, reduction),
      climb: reduceSpeed(this.climb, reduction),
      fly: reduceSpeed(this.fly, reduction),
      swim: reduceSpeed(this.swim, reduction),
      hover: this.hover,
    });
  }
}

const ZERO_SPEED = new Speed();
export const DEFAULT_WALK_SPEED = new Speed({ walk: 30 });

export function speed(init?: number | SpeedInit): Speed {
  if (init === undefined) return ZERO_SPEED;
  return typeof init === "number" ? new Speed({ walk: init }) : new Speed(init);
}
