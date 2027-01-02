import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";

export interface SpeedInit {
  readonly walk?: number;
  readonly burrow?: number;
  readonly climb?: number;
  readonly fly?: number;
  readonly swim?: number;
  readonly hover?: boolean;
}

interface SpeedPatch {
  readonly walk?: number;
  readonly burrow?: number | undefined;
  readonly climb?: number | undefined;
  readonly fly?: number | undefined;
  readonly swim?: number | undefined;
  readonly hover?: boolean;
}

export interface EffectiveSpeedOptions {
  readonly reduction?: number;
  readonly flatDelta?: number;
  readonly multiplier?: number;
  readonly zero?: boolean;
}

export interface EffectiveSpeed {
  readonly walk: number;
  readonly burrow?: number;
  readonly climb?: number;
  readonly fly?: number;
  readonly swim?: number;
  readonly hover: boolean;
}

function normalizeFeet(value: number, label: string): number {
  assertSafeIntegerAtLeast(value, 0, label);
  return value + 0;
}

function normalizeMultiplier(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError("multiplier must be a positive finite number");
  }
  return value;
}

function applyEffective(
  feet: number,
  reduction: number,
  flatDelta: number,
  multiplier: number,
  zero: boolean,
): number {
  if (zero) return 0;
  const raw = BigInt(feet) + BigInt(flatDelta) - BigInt(reduction);
  if (raw <= 0n) return 0;
  const adjusted = Math.floor(Number(raw) * multiplier) + 0;
  assertSafeInteger(adjusted, "effective speed");
  return adjusted;
}

export class Speed {
  readonly walk: number;
  readonly burrow?: number;
  readonly climb?: number;
  readonly fly?: number;
  readonly swim?: number;
  readonly hover: boolean;

  constructor(init: SpeedInit) {
    this.walk = normalizeFeet(init.walk ?? 0, "walk");
    if (init.burrow !== undefined) this.burrow = normalizeFeet(init.burrow, "burrow");
    if (init.climb !== undefined) this.climb = normalizeFeet(init.climb, "climb");
    if (init.fly !== undefined) this.fly = normalizeFeet(init.fly, "fly");
    if (init.swim !== undefined) this.swim = normalizeFeet(init.swim, "swim");
    this.hover = init.hover ?? false;
    if (this.hover && this.fly === undefined) {
      throw new RangeError("hover requires a fly speed");
    }
    Object.freeze(this);
  }

  #with(patch: SpeedPatch): Speed {
    const burrow = "burrow" in patch ? patch.burrow : this.burrow;
    const climb = "climb" in patch ? patch.climb : this.climb;
    const fly = "fly" in patch ? patch.fly : this.fly;
    const swim = "swim" in patch ? patch.swim : this.swim;
    return new Speed({
      walk: patch.walk ?? this.walk,
      ...(burrow !== undefined ? { burrow } : {}),
      ...(climb !== undefined ? { climb } : {}),
      ...(fly !== undefined ? { fly } : {}),
      ...(swim !== undefined ? { swim } : {}),
      hover: patch.hover ?? this.hover,
    });
  }

  withWalk(feet: number): Speed {
    const next = normalizeFeet(feet, "walk");
    return next === this.walk ? this : this.#with({ walk: next });
  }

  withBurrow(feet: number): Speed {
    const next = normalizeFeet(feet, "burrow");
    return next === this.burrow ? this : this.#with({ burrow: next });
  }

  withoutBurrow(): Speed {
    return this.burrow === undefined ? this : this.#with({ burrow: undefined });
  }

  withClimb(feet: number): Speed {
    const next = normalizeFeet(feet, "climb");
    return next === this.climb ? this : this.#with({ climb: next });
  }

  withoutClimb(): Speed {
    return this.climb === undefined ? this : this.#with({ climb: undefined });
  }

  withFly(feet: number, hover?: boolean): Speed {
    const next = normalizeFeet(feet, "fly");
    const nextHover = hover ?? this.hover;
    return next === this.fly && nextHover === this.hover
      ? this
      : this.#with({ fly: next, hover: nextHover });
  }

  withoutFly(): Speed {
    return this.fly === undefined ? this : this.#with({ fly: undefined, hover: false });
  }

  withSwim(feet: number): Speed {
    const next = normalizeFeet(feet, "swim");
    return next === this.swim ? this : this.#with({ swim: next });
  }

  withoutSwim(): Speed {
    return this.swim === undefined ? this : this.#with({ swim: undefined });
  }

  effective(options?: EffectiveSpeedOptions): EffectiveSpeed {
    const reduction = normalizeFeet(options?.reduction ?? 0, "reduction");
    const flatDelta = options?.flatDelta ?? 0;
    assertSafeInteger(flatDelta, "flatDelta");
    const multiplier = normalizeMultiplier(options?.multiplier ?? 1);
    const zero = options?.zero === true;
    return Object.freeze({
      walk: applyEffective(this.walk, reduction, flatDelta, multiplier, zero),
      ...(this.burrow !== undefined ? { burrow: applyEffective(this.burrow, reduction, flatDelta, multiplier, zero) } : {}),
      ...(this.climb !== undefined ? { climb: applyEffective(this.climb, reduction, flatDelta, multiplier, zero) } : {}),
      ...(this.fly !== undefined ? { fly: applyEffective(this.fly, reduction, flatDelta, multiplier, zero) } : {}),
      ...(this.swim !== undefined ? { swim: applyEffective(this.swim, reduction, flatDelta, multiplier, zero) } : {}),
      hover: this.hover,
    });
  }
}

const ZERO_SPEED = new Speed({});
export const DEFAULT_WALK_SPEED = new Speed({ walk: 30 });

export function speed(walk?: number): Speed {
  return walk === undefined ? ZERO_SPEED : new Speed({ walk });
}
