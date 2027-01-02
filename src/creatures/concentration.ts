import {
  advanceTimedTime,
  advanceTimedTurn,
  finishTimedRest,
  normalizeDuration,
  type Duration,
  type DurationInput,
  type RestType,
  type TimeDurationSpec,
  type TimedEffect,
  type TurnPhase,
} from "../duration/index.js";
import { assertNonEmptyString } from "../internal/validation.js";

export interface ActiveConcentrationInit {
  readonly effectId: string;
  readonly source?: string;
  readonly duration?: DurationInput;
}

export interface ActiveConcentration extends TimedEffect {
  readonly effectId: string;
  readonly source?: string;
  readonly duration: Duration;
}

export function normalizeConcentration(init: ActiveConcentrationInit): ActiveConcentration {
  return Object.freeze({
    effectId: assertNonEmptyString(init.effectId, "concentration.effectId"),
    duration: normalizeDuration(init.duration),
    ...(init.source !== undefined ? { source: assertNonEmptyString(init.source, "concentration.source") } : {}),
  });
}

export function sameConcentration(a: ActiveConcentration | undefined, b: ActiveConcentration): boolean {
  return a !== undefined && a.effectId === b.effectId && a.source === b.source && a.duration.equals(b.duration);
}

function withDuration(entry: ActiveConcentration, duration: Duration): ActiveConcentration {
  return Object.freeze({ ...entry, duration });
}

function applyTick(
  current: ActiveConcentration | undefined,
  next: readonly ActiveConcentration[] | undefined,
): ActiveConcentration | undefined {
  return next === undefined ? current : next[0];
}

export function advanceConcentrationTime(
  current: ActiveConcentration | undefined,
  spec: TimeDurationSpec,
): ActiveConcentration | undefined {
  return current === undefined ? undefined : applyTick(current, advanceTimedTime([current], spec, withDuration));
}

export function advanceConcentrationTurn(
  current: ActiveConcentration | undefined,
  actorId: string,
  phase: TurnPhase,
): ActiveConcentration | undefined {
  return current === undefined ? undefined : applyTick(current, advanceTimedTurn([current], actorId, phase, withDuration));
}

export function finishConcentrationRest(
  current: ActiveConcentration | undefined,
  rest: RestType,
): ActiveConcentration | undefined {
  return current === undefined ? undefined : applyTick(current, finishTimedRest([current], rest, withDuration));
}

export function endOwnConcentration(
  current: ActiveConcentration | undefined,
  ownerId: string,
  casterId: string,
  effectId?: string,
): ActiveConcentration | undefined {
  const normalizedCaster = assertNonEmptyString(casterId, "casterId");
  const normalizedEffect = effectId !== undefined ? assertNonEmptyString(effectId, "effectId") : undefined;
  if (current === undefined || normalizedCaster !== ownerId) return current;
  return normalizedEffect === undefined || current.effectId === normalizedEffect ? undefined : current;
}
