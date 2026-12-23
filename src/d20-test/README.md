# `book-of-exalted-types/d20-test`

Immutable, serializable D20 Test specifications, results, outcomes, and async event-driven resolution for 5th edition D&D (SRD 5.2.1).

## Imports

```ts
import {
  d20Test,
  D20Test,
  D20TestResult,
  D20TestResolver,
  D20RollSlot,
  InitialD20Step,
  RerollD20Step,
  ReplacedD20Step,
  AppliedFlatModifier,
  AppliedDiceModifier,
  SingleDiePolicy,
  HighestDiePolicy,
  LowestDiePolicy,
  SINGLE_D20_POLICY,
  RerollFacesRule,
  MeetOrBeatEvaluator,
  MEET_OR_BEAT_EVALUATOR,
  TargetTestOutcome,
  RolledTargetOutcome,
  SkippedTargetOutcome,
  OpposedTestOutcome,
  RolledOpposedOutcome,
  SkippedOpposedOutcome,
  BeforeRollEvent,
  ContestBeforeRollEvent,
  RolledAfterRollEvent,
  SkippedAfterRollEvent,
  AfterEvaluateEvent,
  ResolvedEvent,
  type D20SelectionPolicy,
  type D20RerollRule,
  type TargetOutcomeEvaluator,
  type D20TestInterceptor,
} from "book-of-exalted-types/d20-test";
```

## Public Interface

### `d20Test()` & `D20Test<TContext>`
Immutable fluent builder describing a D20 Test specification without embedding RNGs, closures, or event listeners.

- `d20Test()` / `d20Test(context)`: Creates an empty `D20Test` with optional caller-defined `context`.
- `test.plus(modifier, source?)` / `test.minus(modifier, source?)`: Adds or subtracts a flat integer modifier with an optional descriptive `source` label (`0` is a no-op).
- `test.plus(count, die, source?)` / `test.minus(count, die, source?)`: Adds or subtracts bonus/penalty dice with an optional `source` label (`0` is a no-op).
- `test.withAdvantage(source?)` / `test.withAdvantage(count, source?)`: Records an advantage source (default `count = 2`; supports `3`, `4`, etc. with max-wins per side).
- `test.withDisadvantage(source?)` / `test.withDisadvantage(count, source?)`: Records a disadvantage source. Any advantage plus any disadvantage cancels to `SINGLE_D20_POLICY` (1d20) while preserving both source lists.
- `test.withSelectionPolicy(policy)`: Overrides the default advantage/disadvantage policy with a custom `D20SelectionPolicy` (`{ dieCount, selectSlot(values) }`).
- `test.withFloor(minValue, source?)`: Adds a minimum d20 floor (`1–20`, e.g., Reliable Talent `10`). Multiple floors resolve to the highest `minValue`.
- `test.withRerollRule(rule)`: Registers an automatic pre-roll `D20RerollRule` (e.g., `new RerollFacesRule([1], { source: "Halfling Luck" })`, capped to one die by default per SRD 5.2.1).
- `test.withFixedD20(value, source?)`: Sets a predetermined d20 face (`1–20`, e.g., Portent), bypassing d20 RNG and automatic reroll rules.
- `test.withContext(nextContext)`: Returns a new `D20Test` with updated context metadata.

### `D20TestResult<TContext>` & `D20RollSlot`
Immutable snapshot of a rolled D20 Test with structured per-slot audit history and synchronous post-roll transforms.

- `result.slots`: Frozen `readonly D20RollSlot[]`. Each slot tracks `steps` (`InitialD20Step`, `RerollD20Step`, `ReplacedD20Step`), `initialValue`, `value`, `wasRerolled`, and `wasReplaced`.
- `result.selectedSlotIndex` / `result.selectedSlot`: Dynamically selected slot from `selectionPolicy`.
- `result.rawD20` / `result.effectiveD20` / `result.isFloorApplied`: Raw chosen face vs. floored effective value.
- `result.isNatural1` / `result.isNatural20`: Inspects `rawD20` (distinct from `effectiveD20`).
- `result.modifiers` / `result.modifierTotal` / `result.total`: Ordered `AppliedFlatModifier` and `AppliedDiceModifier` entries and dynamically computed totals.
- `result.plus(modifier, source?)` / `result.minus(modifier, source?)`: Returns a new result with a flat post-roll modifier.
- `result.plus(count, die, options?)` / `result.minus(count, die, options?)`: Rolls and appends a post-roll dice modifier (`options?: { rng?, source? }`).
- `result.rerollDie(slotIndex, options?)`: Appends a `RerollD20Step` to one slot (SRD 5.2.1 single-die rule under advantage/disadvantage).
- `result.replaceDie(slotIndex, value, source?)`: Appends a `ReplacedD20Step` to one slot.
- `result.rerollAll(options?)`: Appends a `RerollD20Step` to every slot.

### Target & Opposed Outcomes
Concrete outcome classes narrowed via `instanceof` (`TargetTestOutcome`, `OpposedTestOutcome`) and boolean `outcome.rolled`:

- `RolledTargetOutcome`: `rolled === true`, `result`, `target`, `margin`, `naturalSucceeded`, `succeeded`, `override`, `withResult(result)`, `withOverride(succeeded, source?)`.
- `SkippedTargetOutcome`: `rolled === false`, `test`, `target`, `forced`, `source`, `naturalSucceeded`, `succeeded`, `override`, `withResult(result)`, `withOverride(succeeded, source?)`.
- `RolledOpposedOutcome`: `rolled === true`, `initiator`, `opponent`, `margin` (`>= 0` succeeds — ties favor initiator), `isInitiatorPreRolled`, `isOpponentPreRolled`, `withInitiator(result)`, `withOpponent(result)`, `withOverride(succeeded, source?)`.
- `SkippedOpposedOutcome`: `rolled === false`, `initiator`, `opponent`, `forced`, `source`, `isInitiatorPreRolled`, `isOpponentPreRolled`, `withResults(initiator, opponent)`, `withOverride(succeeded, source?)`.
- `TargetOutcomeEvaluator`: Pluggable `evaluate({ rawD20, total }, target): boolean` interface (default `MEET_OR_BEAT_EVALUATOR`).

### `D20TestResolver<TContext>`
Async lifecycle runner managing RNG and encounter-wide interceptors.

- `new D20TestResolver(rng?)`: Uses `SystemRandom` by default.
- `resolver.register(interceptor)`: Registers an interceptor with optional `priority` (default `0`, higher runs first, ties by registration order) and optional `beforeRoll`, `afterRoll`, `afterEvaluate`, and `resolved` hooks. Returns an idempotent `Unsubscribe` callback.
- `await resolver.resolve(test, options?)`: Runs `beforeRoll` → roll → `afterRoll` → `resolved` and returns `D20TestResult`.
- `await resolver.resolveAgainst(test, target, options?)`: Runs `beforeRoll` → roll (unless short-circuited) → `afterRoll` → evaluate → `afterEvaluate` → `resolved` and returns `TargetOutcome`.
- `await resolver.resolveOpposed(initiator, opponent, options?)`: Resolves unrolled sides sequentially (initiator then opponent, skipping roll phases for already-rolled `D20TestResult`s and flipping short-circuit polarity if the opponent forces an outcome), then runs `afterEvaluate` → `resolved` and returns `OpposedOutcome`.

## Examples

```ts
import { D4, D8 } from "book-of-exalted-types/dice";
import {
  ContestBeforeRollEvent,
  D20TestResolver,
  RerollFacesRule,
  RolledAfterRollEvent,
  RolledTargetOutcome,
  d20Test,
  type D20SelectionPolicy,
} from "book-of-exalted-types/d20-test";

const resolver = new D20TestResolver<{ actorId: string }>();

// Standalone roll with modifiers, triple advantage, floor, and Halfling Luck
const stealth = d20Test({ actorId: "rogue-1" })
  .plus(4, "Dexterity")
  .plus(6, "Expertise")
  .plus(1, D4, "Guidance")
  .withAdvantage(3, "Elven Accuracy")
  .withFloor(10, "Reliable Talent")
  .withRerollRule(new RerollFacesRule([1], { source: "Halfling Luck" }));

const stealthResult = await resolver.resolve(stealth);

// Encounter-wide async interceptor for reactions and UI decisions
const unsubscribe = resolver.register({
  priority: 10,
  beforeRoll: (event) => {
    if (event instanceof ContestBeforeRollEvent && event.test.context.actorId === "blinded-guard") {
      return event.fail("Blinded");
    }
  },
  afterRoll: async (event) => {
    if (event instanceof RolledAfterRollEvent && event.result.rawD20 < 5) {
      return event.result.rerollDie(0, { rng: event.rng, source: "Heroic Inspiration" });
    }
  },
  afterEvaluate: async (event) => {
    if (event.outcome instanceof RolledTargetOutcome && !event.outcome.succeeded) {
      return event.outcome.withResult(
        event.outcome.result.plus(1, D8, { rng: event.rng, source: "Bardic Inspiration" }),
      );
    }
  },
});

const saveOutcome = await resolver.resolveAgainst(d20Test({ actorId: "fighter-1" }).plus(3), 15);
const opposedOutcome = await resolver.resolveOpposed(
  d20Test({ actorId: "guard-1" }).plus(2),
  stealthResult,
);

unsubscribe();

// Custom serializable selection policy: roll 2, take the one further from 10
class FurthestFromPolicy implements D20SelectionPolicy {
  readonly dieCount = 2;
  constructor(readonly pivot: number) {
    Object.freeze(this);
  }
  selectSlot(values: readonly number[]): number {
    return Math.abs(values[1]! - this.pivot) > Math.abs(values[0]! - this.pivot) ? 1 : 0;
  }
}

const wildResult = await resolver.resolve(
  d20Test({ actorId: "wild-mage" }).withSelectionPolicy(new FurthestFromPolicy(10)),
);
```
