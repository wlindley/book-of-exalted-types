# `book-of-exalted-types/duration`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) effect durations and expiry triggers shared across conditions, active effects, combat, exploration, and spells.

## Imports

```ts
import {
  ConcentrationDuration,
  INDEFINITE_DURATION,
  IndefiniteDuration,
  RestDuration,
  TimeDuration,
  TurnDuration,
  normalizeDuration,
  type ConcentrationDurationOptions,
  type Duration,
  type DurationInput,
  type RestExpiry,
  type RestType,
  type SerializedDuration,
  type TimeDurationSpec,
  type TimedEffect,
  type TurnPhase,
} from "book-of-exalted-types/duration";
```

## Public Interface

### `Duration`, `TimedEffect`, & Built-In Duration Classes
- `Duration`: Polymorphic interface (`kind`, `advanceTime(seconds)`, `advanceTurn(actorId, phase)`, `finishRest(rest)`, `endConcentration(casterId, effectId?)`, `equals(other)`).
- `TimedEffect`: Shared structural contract `{ readonly duration: Duration; readonly source?: string; readonly originId?: string }` composed by conditions and active effects.
- `INDEFINITE_DURATION` / `new IndefiniteDuration()`: Shared frozen singleton (`kind: "indefinite"`).
- `new TimeDuration(duration: TimeDurationSpec | number)` / `TimeDuration.from(spec: TimeDurationSpec)`: Frozen time-based duration (`kind: "time"`, `remainingSeconds >= 1`; `TimeDurationSpec`: `{ rounds?, seconds?, minutes?, hours?, days? }` with 1 round = 6s, 1 min = 60s, 1 hr = 3600s, 1 day = 86400s).
- `new TurnDuration(actorId: string, phase: TurnPhase, turnsRemaining?: number)`: Frozen turn-boundary duration (`kind: "until-turn"`, `TurnPhase = "start" | "end"`, `turnsRemaining >= 1`, defaulting to `1`).
- `new RestDuration(rest: RestExpiry)`: Frozen rest-expiry duration (`kind: "rest"`, `RestExpiry = "short" | "long" | "any"`).
- `new ConcentrationDuration(casterId: string, options?: ConcentrationDurationOptions)`: Frozen concentration duration (`kind: "concentration"`, optional `effectId` and optional `duration: TimeDurationSpec | number` time cap stored as `remainingSeconds` and ticked by `advanceTime`).

### `normalizeDuration()`, `DurationInput`, & `SerializedDuration`
- `DurationInput`: Accepts a `Duration` instance, a `SerializedDuration` JSON object, or a `TimeDurationSpec` shorthand (such as `{ minutes: 1 }`).
- `normalizeDuration(input?: DurationInput): Duration`: Rehydrates any `DurationInput` into a frozen `Duration` instance (defaulting `undefined` to `INDEFINITE_DURATION`).

## Examples

```ts
import {
  ConcentrationDuration,
  RestDuration,
  TimeDuration,
  TurnDuration,
  normalizeDuration,
} from "book-of-exalted-types/duration";

const spell = new ConcentrationDuration("wizard-1", { effectId: "bless", duration: { minutes: 1 } });
const ticked = spell.advanceTime(6);
const restored = normalizeDuration(JSON.parse(JSON.stringify(ticked)));

const untilNextTurn = new TurnDuration("fighter-1", "start");
untilNextTurn.advanceTurn("fighter-1", "start"); // undefined

const untilRest = new RestDuration("short");
untilRest.finishRest("short"); // undefined

TimeDuration.from({ rounds: 10 }).remainingSeconds; // 60
```
