import { assertNonEmptyString, assertSafeIntegerAtLeast } from "../internal/validation.js";

export type TurnPhase = "start" | "end";
export type RestType = "short" | "long";
export type RestExpiry = RestType | "any";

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
  advanceTurn(actorId: string, phase: TurnPhase): ConditionDuration | undefined;
  finishRest(rest: RestType): ConditionDuration | undefined;
  endConcentration(casterId: string, effectId?: string): ConditionDuration | undefined;
  equals(other: ConditionDuration): boolean;
}

export function assertNonEmptyId(value: string, label: string): string {
  return assertNonEmptyString(value, label);
}

abstract class ConditionDurationBase implements ConditionDuration {
  abstract readonly kind: string;
  advanceTime(seconds: number): ConditionDuration | undefined {
    assertSafeIntegerAtLeast(seconds, 0, "seconds");
    return this;
  }
  advanceTurn(actorId: string, _phase: TurnPhase): ConditionDuration | undefined {
    assertNonEmptyId(actorId, "actorId");
    return this;
  }
  finishRest(_rest: RestType): ConditionDuration | undefined {
    return this;
  }
  endConcentration(casterId: string, effectId?: string): ConditionDuration | undefined {
    assertNonEmptyId(casterId, "casterId");
    if (effectId !== undefined) assertNonEmptyId(effectId, "effectId");
    return this;
  }
  abstract equals(other: ConditionDuration): boolean;
}

export class IndefiniteDuration extends ConditionDurationBase {
  readonly kind = "indefinite" as const;

  constructor() {
    super();
    Object.freeze(this);
  }

  override equals(other: ConditionDuration): boolean {
    return other instanceof IndefiniteDuration;
  }
}

export const INDEFINITE_DURATION: IndefiniteDuration = new IndefiniteDuration();

export const UNIT_SECONDS: readonly (readonly [keyof Omit<TimeDurationSpec, "kind">, bigint])[] = Object.freeze([
  ["seconds", 1n], ["rounds", 6n], ["minutes", 60n], ["hours", 3600n], ["days", 86400n],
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

function resolvePositiveSeconds(duration: TimeDurationSpec | number, label: string): number {
  if (typeof duration === "number") {
    assertSafeIntegerAtLeast(duration, 1, label);
    return duration;
  }
  return resolveTimeSeconds(duration, 1);
}

export class TimeDuration extends ConditionDurationBase {
  readonly kind = "time" as const;
  readonly remainingSeconds: number;

  constructor(duration: TimeDurationSpec | number) {
    super();
    this.remainingSeconds = resolvePositiveSeconds(duration, "remainingSeconds");
    Object.freeze(this);
  }

  static from(spec: TimeDurationSpec): TimeDuration {
    return new TimeDuration(spec);
  }

  override advanceTime(seconds: number): TimeDuration | undefined {
    assertSafeIntegerAtLeast(seconds, 0, "seconds");
    if (seconds === 0) return this;
    return seconds >= this.remainingSeconds ? undefined : new TimeDuration(this.remainingSeconds - seconds);
  }

  override equals(other: ConditionDuration): boolean {
    return other instanceof TimeDuration && other.remainingSeconds === this.remainingSeconds;
  }
}

export class TurnDuration extends ConditionDurationBase {
  readonly kind = "until-turn" as const;
  readonly actorId: string;
  readonly phase: TurnPhase;
  readonly turnsRemaining: number;

  constructor(actorId: string, phase: TurnPhase, turnsRemaining = 1) {
    super();
    assertSafeIntegerAtLeast(turnsRemaining, 1, "turnsRemaining");
    this.actorId = assertNonEmptyId(actorId, "actorId");
    this.phase = phase;
    this.turnsRemaining = turnsRemaining;
    Object.freeze(this);
  }

  override advanceTurn(actorId: string, phase: TurnPhase): TurnDuration | undefined {
    const trimmed = assertNonEmptyId(actorId, "actorId");
    if (trimmed !== this.actorId || phase !== this.phase) return this;
    return this.turnsRemaining <= 1 ? undefined : new TurnDuration(this.actorId, this.phase, this.turnsRemaining - 1);
  }

  override equals(other: ConditionDuration): boolean {
    return (
      other instanceof TurnDuration &&
      other.actorId === this.actorId &&
      other.phase === this.phase &&
      other.turnsRemaining === this.turnsRemaining
    );
  }
}

export class RestDuration extends ConditionDurationBase {
  readonly kind = "rest" as const;
  readonly rest: RestExpiry;

  constructor(rest: RestExpiry) {
    super();
    this.rest = rest;
    Object.freeze(this);
  }

  override finishRest(rest: RestType): RestDuration | undefined {
    return this.rest === "any" || this.rest === rest ? undefined : this;
  }

  override equals(other: ConditionDuration): boolean {
    return other instanceof RestDuration && other.rest === this.rest;
  }
}

export interface ConcentrationDurationOptions {
  readonly effectId?: string;
  readonly duration?: TimeDurationSpec | number;
}

export class ConcentrationDuration extends ConditionDurationBase {
  readonly kind = "concentration" as const;
  readonly casterId: string;
  readonly effectId?: string;
  readonly remainingSeconds?: number;

  constructor(casterId: string, options?: ConcentrationDurationOptions) {
    super();
    this.casterId = assertNonEmptyId(casterId, "casterId");
    if (options?.effectId !== undefined) this.effectId = assertNonEmptyId(options.effectId, "effectId");
    if (options?.duration !== undefined) {
      this.remainingSeconds = resolvePositiveSeconds(options.duration, "duration");
    }
    Object.freeze(this);
  }

  override advanceTime(seconds: number): ConcentrationDuration | undefined {
    assertSafeIntegerAtLeast(seconds, 0, "seconds");
    if (this.remainingSeconds === undefined || seconds === 0) return this;
    if (seconds >= this.remainingSeconds) return undefined;
    const opts: ConcentrationDurationOptions =
      this.effectId !== undefined
        ? { effectId: this.effectId, duration: this.remainingSeconds - seconds }
        : { duration: this.remainingSeconds - seconds };
    return new ConcentrationDuration(this.casterId, opts);
  }

  override endConcentration(casterId: string, effectId?: string): ConcentrationDuration | undefined {
    const trimmedCaster = assertNonEmptyId(casterId, "casterId");
    const trimmedEffect = effectId !== undefined ? assertNonEmptyId(effectId, "effectId") : undefined;
    if (trimmedCaster !== this.casterId) return this;
    return trimmedEffect === undefined || this.effectId === trimmedEffect ? undefined : this;
  }

  override equals(other: ConditionDuration): boolean {
    return (
      other instanceof ConcentrationDuration && other.casterId === this.casterId &&
      other.effectId === this.effectId && other.remainingSeconds === this.remainingSeconds
    );
  }
}

export type SerializedConditionDuration =
  | { readonly kind: "indefinite" }
  | { readonly kind: "time"; readonly remainingSeconds: number }
  | { readonly kind: "until-turn"; readonly actorId: string; readonly phase: TurnPhase; readonly turnsRemaining?: number }
  | { readonly kind: "rest"; readonly rest: RestExpiry }
  | { readonly kind: "concentration"; readonly casterId: string; readonly effectId?: string; readonly remainingSeconds?: number };

export type ConditionDurationInput = ConditionDuration | SerializedConditionDuration | TimeDurationSpec;

export function normalizeDuration(input?: ConditionDurationInput): ConditionDuration {
  if (input === undefined) return INDEFINITE_DURATION;
  if ("advanceTime" in input) return input;
  if ("kind" in input && input.kind !== undefined) {
    switch (input.kind) {
      case "indefinite": return INDEFINITE_DURATION;
      case "time": return new TimeDuration(input.remainingSeconds);
      case "until-turn": return new TurnDuration(input.actorId, input.phase, input.turnsRemaining);
      case "rest": return new RestDuration(input.rest);
      case "concentration": {
        const opts: { effectId?: string; duration?: number } = {};
        if (input.effectId !== undefined) opts.effectId = input.effectId;
        if (input.remainingSeconds !== undefined) opts.duration = input.remainingSeconds;
        return new ConcentrationDuration(input.casterId, opts);
      }
    }
  }
  return new TimeDuration(input);
}
