import { assertSafeIntegerAtLeast } from "../internal/validation.js";

export interface TimeDurationSpec {
  readonly rounds?: number;
  readonly seconds?: number;
  readonly minutes?: number;
  readonly hours?: number;
  readonly days?: number;
  readonly kind?: never;
}

export interface ConditionDuration {
  readonly kind: string;
  advanceTime(seconds: number): ConditionDuration | undefined;
  equals(other: ConditionDuration): boolean;
}

export class IndefiniteDuration implements ConditionDuration {
  readonly kind = "indefinite" as const;

  constructor() {
    Object.freeze(this);
  }

  advanceTime(): IndefiniteDuration {
    return this;
  }

  equals(other: ConditionDuration): boolean {
    return other instanceof IndefiniteDuration;
  }
}

export const INDEFINITE_DURATION: IndefiniteDuration = new IndefiniteDuration();

const UNIT_SECONDS: readonly (readonly [keyof Omit<TimeDurationSpec, "kind">, bigint])[] = Object.freeze([
  ["seconds", 1n],
  ["rounds", 6n],
  ["minutes", 60n],
  ["hours", 3600n],
  ["days", 86400n],
]);

export function resolveTimeSeconds(spec: TimeDurationSpec, minTotal: 0 | 1): number {
  let total = 0n;
  for (const [unit, multiplier] of UNIT_SECONDS) {
    const value = spec[unit];
    if (value !== undefined) {
      assertSafeIntegerAtLeast(value, 0, unit);
      total += BigInt(value) * multiplier;
    }
  }
  if (total < BigInt(minTotal) || total > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`duration total seconds must be an integer between ${minTotal} and ${Number.MAX_SAFE_INTEGER}`);
  }
  return Number(total);
}

export class TimeDuration implements ConditionDuration {
  readonly kind = "time" as const;
  readonly remainingSeconds: number;

  constructor(remainingSeconds: number) {
    assertSafeIntegerAtLeast(remainingSeconds, 1, "remainingSeconds");
    this.remainingSeconds = remainingSeconds + 0;
    Object.freeze(this);
  }

  static from(spec: TimeDurationSpec): TimeDuration {
    return new TimeDuration(resolveTimeSeconds(spec, 1));
  }

  advanceTime(seconds: number): TimeDuration | undefined {
    assertSafeIntegerAtLeast(seconds, 0, "seconds");
    if (seconds === 0) return this;
    return seconds >= this.remainingSeconds ? undefined : new TimeDuration(this.remainingSeconds - seconds);
  }

  equals(other: ConditionDuration): boolean {
    return other instanceof TimeDuration && other.remainingSeconds === this.remainingSeconds;
  }
}

export type SerializedConditionDuration =
  | { readonly kind: "indefinite" }
  | { readonly kind: "time"; readonly remainingSeconds: number };

export type ConditionDurationInput = ConditionDuration | SerializedConditionDuration | TimeDurationSpec;

export function normalizeDuration(input?: ConditionDurationInput): ConditionDuration {
  if (input === undefined) return INDEFINITE_DURATION;
  if ("advanceTime" in input) return input;
  if ("kind" in input && input.kind !== undefined) {
    return input.kind === "indefinite" ? INDEFINITE_DURATION : new TimeDuration(input.remainingSeconds);
  }
  return TimeDuration.from(input);
}
