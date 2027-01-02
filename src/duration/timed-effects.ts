import { resolveTimeSeconds, type TimeDurationSpec } from "../internal/time-spec.js";
import { assertNonEmptyString } from "../internal/validation.js";
import type { Duration, RestType, TimedEffect, TurnPhase } from "./duration.js";

function tickEntries<T extends TimedEffect>(
  entries: readonly T[],
  tick: (duration: Duration) => Duration | undefined,
  withDuration: (entry: T, duration: Duration) => T,
): readonly T[] | undefined {
  let changed = false;
  const next: T[] = [];
  for (const entry of entries) {
    const updated = tick(entry.duration);
    if (updated === undefined) {
      changed = true;
    } else if (updated === entry.duration) {
      next.push(entry);
    } else {
      changed = true;
      next.push(withDuration(entry, updated));
    }
  }
  return changed ? Object.freeze(next) : undefined;
}

export function advanceTimedTime<T extends TimedEffect>(
  entries: readonly T[],
  spec: TimeDurationSpec,
  withDuration: (entry: T, duration: Duration) => T,
): readonly T[] | undefined {
  const seconds = resolveTimeSeconds(spec, 0);
  return seconds === 0 ? undefined : tickEntries(entries, (d) => d.advanceTime(seconds), withDuration);
}

export function advanceTimedTurn<T extends TimedEffect>(
  entries: readonly T[],
  actorId: string,
  phase: TurnPhase,
  withDuration: (entry: T, duration: Duration) => T,
): readonly T[] | undefined {
  const trimmed = assertNonEmptyString(actorId, "actorId");
  return tickEntries(entries, (d) => d.advanceTurn(trimmed, phase), withDuration);
}

export function finishTimedRest<T extends TimedEffect>(
  entries: readonly T[],
  rest: RestType,
  withDuration: (entry: T, duration: Duration) => T,
): readonly T[] | undefined {
  return tickEntries(entries, (d) => d.finishRest(rest), withDuration);
}

export function endTimedConcentration<T extends TimedEffect>(
  entries: readonly T[],
  casterId: string,
  effectId: string | undefined,
  withDuration: (entry: T, duration: Duration) => T,
): readonly T[] | undefined {
  const trimmedCaster = assertNonEmptyString(casterId, "casterId");
  const trimmedEffect = effectId !== undefined ? assertNonEmptyString(effectId, "effectId") : undefined;
  return tickEntries(entries, (d) => d.endConcentration(trimmedCaster, trimmedEffect), withDuration);
}
