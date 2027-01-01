import { resolveTimeSeconds, type TimeDurationSpec } from "../internal/time-spec.js";
import { assertNonEmptyString, assertSafeIntegerAtLeast } from "../internal/validation.js";

export type { TimeDurationSpec };

export enum DurationKind {
  INDEFINITE = "indefinite",
  TIME = "time",
  UNTIL_TURN = "until-turn",
  REST = "rest",
  CONCENTRATION = "concentration",
}

export const ALL_DURATION_KINDS = Object.freeze([
  DurationKind.INDEFINITE,
  DurationKind.TIME,
  DurationKind.UNTIL_TURN,
  DurationKind.REST,
  DurationKind.CONCENTRATION,
] as const);

export enum TurnPhase {
  START = "start",
  END = "end",
}

export const ALL_TURN_PHASES = Object.freeze([TurnPhase.START, TurnPhase.END] as const);

export enum RestType {
  SHORT = "short",
  LONG = "long",
}

export const ALL_REST_TYPES = Object.freeze([RestType.SHORT, RestType.LONG] as const);

export enum RestExpiry {
  SHORT = "short",
  LONG = "long",
  ANY = "any",
}

export const ALL_REST_EXPIRIES = Object.freeze([RestExpiry.SHORT, RestExpiry.LONG, RestExpiry.ANY] as const);

export interface Duration {
  readonly kind: string;
  advanceTime(seconds: number): Duration | undefined;
  advanceTurn(actorId: string, phase: TurnPhase): Duration | undefined;
  finishRest(rest: RestType): Duration | undefined;
  endConcentration(casterId: string, effectId?: string): Duration | undefined;
  equals(other: Duration): boolean;
}

export interface TimedEffect {
  readonly duration: Duration;
  readonly source?: string;
  readonly originId?: string;
}

abstract class DurationBase implements Duration {
  abstract readonly kind: string;
  advanceTime(seconds: number): Duration | undefined {
    assertSafeIntegerAtLeast(seconds, 0, "seconds");
    return this;
  }
  advanceTurn(actorId: string, _phase: TurnPhase): Duration | undefined {
    assertNonEmptyString(actorId, "actorId");
    return this;
  }
  finishRest(_rest: RestType): Duration | undefined {
    return this;
  }
  endConcentration(casterId: string, effectId?: string): Duration | undefined {
    assertNonEmptyString(casterId, "casterId");
    if (effectId !== undefined) assertNonEmptyString(effectId, "effectId");
    return this;
  }
  abstract equals(other: Duration): boolean;
}

export class IndefiniteDuration extends DurationBase {
  readonly kind = DurationKind.INDEFINITE;

  constructor() {
    super();
    Object.freeze(this);
  }

  override equals(other: Duration): boolean {
    return other instanceof IndefiniteDuration;
  }
}

export const INDEFINITE_DURATION: IndefiniteDuration = new IndefiniteDuration();

function resolvePositiveSeconds(duration: TimeDurationSpec | number, label: string): number {
  if (typeof duration === "number") {
    assertSafeIntegerAtLeast(duration, 1, label);
    return duration;
  }
  return resolveTimeSeconds(duration, 1);
}

export class TimeDuration extends DurationBase {
  readonly kind = DurationKind.TIME;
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

  override equals(other: Duration): boolean {
    return other instanceof TimeDuration && other.remainingSeconds === this.remainingSeconds;
  }
}

export class TurnDuration extends DurationBase {
  readonly kind = DurationKind.UNTIL_TURN;
  readonly actorId: string;
  readonly phase: TurnPhase;
  readonly turnsRemaining: number;

  constructor(actorId: string, phase: TurnPhase, turnsRemaining = 1) {
    super();
    assertSafeIntegerAtLeast(turnsRemaining, 1, "turnsRemaining");
    this.actorId = assertNonEmptyString(actorId, "actorId");
    this.phase = phase;
    this.turnsRemaining = turnsRemaining;
    Object.freeze(this);
  }

  override advanceTurn(actorId: string, phase: TurnPhase): TurnDuration | undefined {
    const trimmed = assertNonEmptyString(actorId, "actorId");
    if (trimmed !== this.actorId || phase !== this.phase) return this;
    return this.turnsRemaining <= 1 ? undefined : new TurnDuration(this.actorId, this.phase, this.turnsRemaining - 1);
  }

  override equals(other: Duration): boolean {
    return (
      other instanceof TurnDuration &&
      other.actorId === this.actorId &&
      other.phase === this.phase &&
      other.turnsRemaining === this.turnsRemaining
    );
  }
}

export class RestDuration extends DurationBase {
  readonly kind = DurationKind.REST;
  readonly rest: RestExpiry;

  constructor(rest: RestExpiry) {
    super();
    this.rest = rest;
    Object.freeze(this);
  }

  override finishRest(rest: RestType): RestDuration | undefined {
    switch (this.rest) {
      case RestExpiry.ANY: return undefined;
      case RestExpiry.SHORT: return rest === RestType.SHORT ? undefined : this;
      case RestExpiry.LONG: return rest === RestType.LONG ? undefined : this;
    }
  }

  override equals(other: Duration): boolean {
    return other instanceof RestDuration && other.rest === this.rest;
  }
}

export interface ConcentrationDurationOptions {
  readonly effectId?: string;
  readonly duration?: TimeDurationSpec | number;
}

export class ConcentrationDuration extends DurationBase {
  readonly kind = DurationKind.CONCENTRATION;
  readonly casterId: string;
  readonly effectId?: string;
  readonly remainingSeconds?: number;

  constructor(casterId: string, options?: ConcentrationDurationOptions) {
    super();
    this.casterId = assertNonEmptyString(casterId, "casterId");
    if (options?.effectId !== undefined) this.effectId = assertNonEmptyString(options.effectId, "effectId");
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
    const trimmedCaster = assertNonEmptyString(casterId, "casterId");
    const trimmedEffect = effectId !== undefined ? assertNonEmptyString(effectId, "effectId") : undefined;
    if (trimmedCaster !== this.casterId) return this;
    return trimmedEffect === undefined || this.effectId === trimmedEffect ? undefined : this;
  }

  override equals(other: Duration): boolean {
    return (
      other instanceof ConcentrationDuration && other.casterId === this.casterId &&
      other.effectId === this.effectId && other.remainingSeconds === this.remainingSeconds
    );
  }
}

export type SerializedDuration =
  | { readonly kind: DurationKind.INDEFINITE }
  | { readonly kind: DurationKind.TIME; readonly remainingSeconds: number }
  | { readonly kind: DurationKind.UNTIL_TURN; readonly actorId: string; readonly phase: TurnPhase; readonly turnsRemaining?: number }
  | { readonly kind: DurationKind.REST; readonly rest: RestExpiry }
  | { readonly kind: DurationKind.CONCENTRATION; readonly casterId: string; readonly effectId?: string; readonly remainingSeconds?: number };

export type DurationInput = Duration | SerializedDuration | TimeDurationSpec;

export function normalizeDuration(input?: DurationInput): Duration {
  if (input === undefined) return INDEFINITE_DURATION;
  if ("advanceTime" in input) return input;
  if ("kind" in input) {
    switch (input.kind) {
      case DurationKind.INDEFINITE: return INDEFINITE_DURATION;
      case DurationKind.TIME: return new TimeDuration(input.remainingSeconds);
      case DurationKind.UNTIL_TURN: return new TurnDuration(input.actorId, input.phase, input.turnsRemaining);
      case DurationKind.REST: return new RestDuration(input.rest);
      case DurationKind.CONCENTRATION: {
        const opts: { effectId?: string; duration?: number } = {};
        if (input.effectId !== undefined) opts.effectId = input.effectId;
        if (input.remainingSeconds !== undefined) opts.duration = input.remainingSeconds;
        return new ConcentrationDuration(input.casterId, opts);
      }
    }
  }
  return new TimeDuration(input);
}
