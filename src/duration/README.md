# `book-of-exalted-types/duration`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) effect durations and expiry triggers shared across conditions, active effects, combat, exploration, and spells.

## Imports

```ts
import {
  ALL_DURATION_KINDS,
  ALL_REST_EXPIRIES,
  ALL_REST_TYPES,
  ALL_TURN_PHASES,
  ConcentrationDuration,
  DurationKind,
  INDEFINITE_DURATION,
  IndefiniteDuration,
  RestDuration,
  RestExpiry,
  RestType,
  TimeDuration,
  TurnDuration,
  TurnPhase,
  advanceTimedTime,
  advanceTimedTurn,
  endTimedConcentration,
  finishTimedRest,
  normalizeDuration,
  type ConcentrationDurationOptions,
  type Duration,
  type DurationInput,
  type SerializedDuration,
  type TimeDurationSpec,
  type TimedEffect,
} from "book-of-exalted-types/duration";
```

## Public Interface

### Enums & Tuples
- `DurationKind` & `ALL_DURATION_KINDS`: Closed enum (`INDEFINITE = "indefinite"`, `TIME = "time"`, `UNTIL_TURN = "until-turn"`, `REST = "rest"`, `CONCENTRATION = "concentration"`) and frozen tuple.
- `TurnPhase` & `ALL_TURN_PHASES`: Closed enum (`START = "start"`, `END = "end"`) and frozen tuple.
- `RestType` & `ALL_REST_TYPES`: Closed enum (`SHORT = "short"`, `LONG = "long"`) and frozen tuple.
- `RestExpiry` & `ALL_REST_EXPIRIES`: Closed enum (`SHORT = "short"`, `LONG = "long"`, `ANY = "any"`) and frozen tuple.

### `Duration`, `TimedEffect`, & Built-In Duration Classes
- `Duration`: Polymorphic interface (`kind`, `advanceTime(seconds)`, `advanceTurn(actorId, phase)`, `finishRest(rest)`, `endConcentration(casterId, effectId?)`, `equals(other)`).
- `TimedEffect`: Shared structural contract `{ readonly duration: Duration; readonly source?: string; readonly originId?: string }` composed by conditions and active effects.
- `INDEFINITE_DURATION` / `new IndefiniteDuration()`: Shared frozen singleton (`DurationKind.INDEFINITE`).
- `new TimeDuration(duration: TimeDurationSpec | number)` / `TimeDuration.from(spec: TimeDurationSpec)`: Frozen time-based duration (`DurationKind.TIME`, `remainingSeconds >= 1`; `TimeDurationSpec`: `{ rounds?, seconds?, minutes?, hours?, days? }` with 1 round = 6s, 1 min = 60s, 1 hr = 3600s, 1 day = 86400s).
- `new TurnDuration(actorId: string, phase: TurnPhase, turnsRemaining?: number)`: Frozen turn-boundary duration (`DurationKind.UNTIL_TURN`, `turnsRemaining >= 1`, defaulting to `1`).
- `new RestDuration(rest: RestExpiry)`: Frozen rest-expiry duration (`DurationKind.REST`).
- `new ConcentrationDuration(casterId: string, options?: ConcentrationDurationOptions)`: Frozen concentration duration (`DurationKind.CONCENTRATION`, optional `effectId` and optional `duration: TimeDurationSpec | number` time cap stored as `remainingSeconds` and ticked by `advanceTime`).

### `normalizeDuration()`, `DurationInput`, & `SerializedDuration`
- `DurationInput`: Accepts a `Duration` instance, a `SerializedDuration` JSON object, or a `TimeDurationSpec` shorthand (such as `{ minutes: 1 }`).
- `normalizeDuration(input?: DurationInput): Duration`: Rehydrates any `DurationInput` into a frozen `Duration` instance (defaulting `undefined` to `INDEFINITE_DURATION`).

### Shared `TimedEffect` Ticking Helpers
- `advanceTimedTime(entries, spec, withDuration)`, `advanceTimedTurn(entries, actorId, phase, withDuration)`, `finishTimedRest(entries, rest, withDuration)`, `endTimedConcentration(entries, casterId, effectId, withDuration)`: Pure helpers shared by `Conditions` and `ActiveEffects` that tick any `readonly T[]` (`T extends TimedEffect`), returning `undefined` when unchanged or a new frozen array of remaining/updated entries.

## Examples

```ts
import {
  ConcentrationDuration,
  RestDuration,
  RestExpiry,
  RestType,
  TimeDuration,
  TurnDuration,
  TurnPhase,
  normalizeDuration,
} from "book-of-exalted-types/duration";

const spell = new ConcentrationDuration("wizard-1", { effectId: "bless", duration: { minutes: 1 } });
const ticked = spell.advanceTime(6);
const restored = normalizeDuration(JSON.parse(JSON.stringify(ticked)));

const untilNextTurn = new TurnDuration("fighter-1", TurnPhase.START);
untilNextTurn.advanceTurn("fighter-1", TurnPhase.START); // undefined

const untilRest = new RestDuration(RestExpiry.SHORT);
untilRest.finishRest(RestType.SHORT); // undefined

TimeDuration.from({ rounds: 10 }).remainingSeconds; // 60
```
