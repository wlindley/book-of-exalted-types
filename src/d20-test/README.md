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
  D20RollStep,
  InitialD20Step,
  RerollD20Step,
  ReplacedD20Step,
  AppliedFlatModifier,
  AppliedDiceModifier,
  FlatModifierSpec,
  DiceModifierSpec,
  SingleDiePolicy,
  HighestDiePolicy,
  LowestDiePolicy,
  RerollFacesRule,
  MeetOrBeatEvaluator,
  D20TestOutcome,
  TargetTestOutcome,
  RolledTargetOutcome,
  SkippedTargetOutcome,
  OpposedTestOutcome,
  RolledOpposedOutcome,
  SkippedOpposedOutcome,
  BeforeRollEvent,
  StandaloneBeforeRollEvent,
  ContestBeforeRollEvent,
  AfterRollEvent,
  RolledAfterRollEvent,
  SkippedAfterRollEvent,
  AfterEvaluateEvent,
  ResolvedEvent,
  type AdvantageSource,
  type D20Floor,
  type FixedD20,
  type D20TestInit,
  type RollActionOptions,
  type AppliedModifier,
  type ModifierSpec,
  type D20SelectionPolicy,
  type D20RerollRule,
  type RerollFacesOptions,
  type OutcomeOverride,
  type TargetRollSnapshot,
  type TargetOutcomeEvaluator,
  type TargetOutcome,
  type OpposedOutcome,
  type ContestOutcome,
  type ResolvedOutcome,
  type ShortCircuitDecision,
  type AnyBeforeRollEvent,
  type AnyAfterRollEvent,
  type BeforeRollReturn,
  type AfterRollReturn,
  type AfterEvaluateReturn,
  type D20TestInterceptor,
  type ResolveOptions,
  type ResolveAgainstOptions,
  type Unsubscribe,
} from "book-of-exalted-types/d20-test";
```

## Public Interface

### `d20Test()` & `D20Test<TContext>`
Immutable, JSON-serializable D20 Test specification.

- `d20Test()` / `d20Test(context)`: Creates an immutable `D20Test` with optional caller-defined `context`.
- `new D20Test(init: D20TestInit<TContext>)`: Directly constructs a deeply frozen, validated `D20Test` (`context` is required; collection fields default to `[]` and `customSelectionPolicy`/`fixedD20`/`forcedOutcome`/`evaluator` default to `undefined`).
- **Properties**: `context`, `modifiers` (`readonly ModifierSpec[]` — `FlatModifierSpec` / `DiceModifierSpec`), `advantageSources` (`readonly AdvantageSource[]`), `disadvantageSources` (`readonly AdvantageSource[]`), `hasAdvantage`, `hasDisadvantage`, `customSelectionPolicy`, `selectionPolicy`, `floors` (`readonly D20Floor[]`), `floor` (highest `D20Floor`), `rerollRules` (`readonly D20RerollRule[]`), `fixedD20` (`FixedD20 | undefined`), `forcedOutcome` (`OutcomeOverride | undefined`), `evaluator` (`TargetOutcomeEvaluator | undefined`).
- `test.plus(modifier, source?)` / `test.minus(modifier, source?)`: Adds or subtracts a flat integer modifier with an optional `source` label (`0` is a no-op; non-safe-integer throws `RangeError`).
- `test.plus(count, die, source?)` / `test.minus(count, die, source?)`: Adds or subtracts bonus/penalty dice with an optional `source` label (`0` is a no-op; negative or non-safe-integer `count` throws `RangeError`).
- `test.withAdvantage(source?)` / `test.withAdvantage(count, source?)`: Adds an advantage source (default `count = 2`, `count >= 2`, max-wins per side).
- `test.withDisadvantage(source?)` / `test.withDisadvantage(count, source?)`: Adds a disadvantage source; any advantage plus any disadvantage cancels to 1d20 while retaining both source lists.
- `test.withSelectionPolicy(policy)`: Overrides advantage/disadvantage with a `D20SelectionPolicy` (`{ kind?, dieCount, selectSlot(values) }`, `dieCount >= 1`). Built-in frozen policy classes: `new SingleDiePolicy()` (`kind: "single"`, `dieCount: 1`), `new HighestDiePolicy(dieCount)` (`kind: "highest"`, `dieCount >= 1`), and `new LowestDiePolicy(dieCount)` (`kind: "lowest"`, `dieCount >= 1`; throws `RangeError` for invalid `dieCount`, and `selectSlot(values)` throws `RangeError` for empty `values`).
- `test.withFloor(minValue, source?)`: Sets a minimum d20 floor (`1–20`, e.g., Reliable Talent `10`); multiple floors resolve to the highest `minValue`.
- `test.withRerollRule(rule)`: Registers an automatic pre-roll `D20RerollRule` (e.g., `new RerollFacesRule([1], { maxRerolls: 1, source: "Halfling Luck" })` with `kind: "reroll-faces"`, prioritizing the selected slot when multiple slots match).
- `test.withFixedD20(value, source?)`: Sets a predetermined d20 face (`1–20`, e.g., Portent), bypassing d20 RNG and automatic reroll rules.
- `test.withForcedOutcome(succeeded, source?)`: Sets a pre-roll short-circuit `OutcomeOverride` that skips rolling in `resolveAgainst` and `resolveOpposed` (after `beforeRoll`, unless a `beforeRoll` interceptor short-circuits first) and throws `TypeError` in standalone `resolve`.
- `test.withEvaluator(evaluator)`: Sets the default `TargetOutcomeEvaluator` used by `resolveAgainst` when `options.evaluator` is not provided (ignored by `resolve` and `resolveOpposed`).
- `test.withContext(nextContext)`: Returns a new `D20Test` with updated context metadata.

### Modifiers (`ModifierSpec` & `AppliedModifier`)
- `FlatModifierSpec`: `{ kind: "flat", value, source? }` with `roll(rng)` → `AppliedFlatModifier`.
- `DiceModifierSpec`: `{ kind: "dice", count, die, sign, source? }` with `roll(rng)` → `AppliedDiceModifier`.
- `AppliedFlatModifier`: `{ kind: "flat", value, total, source? }`.
- `AppliedDiceModifier`: `{ kind: "dice", die, rolls, sign, total, source? }`.

### `D20TestResult<TContext>` & `D20RollSlot`
- `D20RollSlot`: Represents a single rolled d20 die within `result.slots`, storing a frozen non-empty `steps` audit history (`D20RollStep`: `InitialD20Step` with `kind: "initial"`, `RerollD20Step` with `kind: "reroll"`, `ReplacedD20Step` with `kind: "replaced"`) along with `initialValue`, `value`, `wasRerolled`, and `wasReplaced`.
- **Properties**: `slots`, `selectionPolicy`, `floor`, `selectedSlotIndex`, `selectedSlot`, `rawD20`, `effectiveD20`, `isFloorApplied`, `isNatural1`, `isNatural20`, `modifiers`, `modifierTotal`, `total`, `context`.
- `result.plus(modifier, source?)` / `result.minus(modifier, source?)`: Returns a new result with a flat post-roll modifier.
- `result.plus(count, die, sourceOrOptions?)` / `result.minus(count, die, sourceOrOptions?)`: Rolls and appends a post-roll dice modifier (`sourceOrOptions?: string | RollActionOptions` where `RollActionOptions` is `{ rng?, source? }`).
- `result.rerollDie(slotIndex, sourceOrOptions?)` / `result.replaceDie(slotIndex, value, source?)` / `result.rerollAll(sourceOrOptions?)`: Post-roll immutable d20 transforms preserving audit history.

### Outcomes (`D20TestOutcome`)
Concrete outcome classes narrowed via `instanceof` (`D20TestOutcome`, `TargetTestOutcome`, `OpposedTestOutcome`), `outcome.kind` (`"target" | "opposed"` on `ContestOutcome`), and boolean `outcome.rolled`. All outcomes expose `kind`, `rolled`, `naturalSucceeded`, `succeeded`, `override` (`OutcomeOverride | undefined`), and `withOverride(succeeded, source?)`.

- `TargetOutcome<TContext>` (`RolledTargetOutcome | SkippedTargetOutcome`, `kind: "target"`):
  - `RolledTargetOutcome`: `kind === "target"`, `rolled === true`, `test`, `target`, `evaluator`, `result`, `margin`, `withResult(result)`, `withOverride(succeeded, source?)`.
  - `SkippedTargetOutcome`: `kind === "target"`, `rolled === false`, `test`, `target`, `evaluator`, `forced` (`OutcomeOverride`), `withResult(result)`, `withOverride(succeeded, source?)`.
  - `TargetOutcomeEvaluator` & `MeetOrBeatEvaluator`: Pluggable `{ kind?, evaluate(roll: TargetRollSnapshot, target: number): boolean }` interface (`TargetRollSnapshot`: `{ rawD20, total }`); `new MeetOrBeatEvaluator()` (`kind: "meet-or-beat"`) is the default meet-or-beat evaluator (`roll.total >= target`).
- `OpposedOutcome<TContext>` (`RolledOpposedOutcome | SkippedOpposedOutcome`, `kind: "opposed"`):
  - `RolledOpposedOutcome`: `kind === "opposed"`, `rolled === true`, `initiator`, `opponent`, `margin` (`>= 0` succeeds — ties favor initiator), `isInitiatorPreRolled`, `isOpponentPreRolled`, `withInitiator(result)`, `withOpponent(result)`, `withOverride(succeeded, source?)`.
  - `SkippedOpposedOutcome`: `kind === "opposed"`, `rolled === false`, `initiator`, `opponent`, `forced` (`OutcomeOverride`), `isInitiatorPreRolled`, `isOpponentPreRolled`, `withResults(initiator, opponent)`, `withOverride(succeeded, source?)`.
- `ContestOutcome<TContext>`: `TargetOutcome<TContext> | OpposedOutcome<TContext>`.
- `ResolvedOutcome<TContext>`: `D20TestResult<TContext> | ContestOutcome<TContext>`.

### Lifecycle Events & `D20TestInterceptor<TContext>`
- `AnyBeforeRollEvent<TContext>` (`StandaloneBeforeRollEvent | ContestBeforeRollEvent`, base `BeforeRollEvent`):
  - `StandaloneBeforeRollEvent`: `canShortCircuit === false`, `test`.
  - `ContestBeforeRollEvent`: `canShortCircuit === true`, `test`, `fail(source?)` / `succeed(source?)` → `ShortCircuitDecision`.
- `AnyAfterRollEvent<TContext>` (`RolledAfterRollEvent | SkippedAfterRollEvent`, base `AfterRollEvent`):
  - `RolledAfterRollEvent`: `rolled === true`, `test`, `result`, `rng`, `roll(test)`.
  - `SkippedAfterRollEvent`: `rolled === false`, `test`, `forced`, `rng`, `roll(test)`, `fail(source?)`, `succeed(source?)`.
- `AfterEvaluateEvent<TContext>`: `outcome` (`ContestOutcome`), `rng`, `roll(test)`.
- `ResolvedEvent<TContext>`: `outcome` (`ResolvedOutcome`).
- `D20TestInterceptor<TContext>`: `{ priority?, beforeRoll?, afterRoll?, afterEvaluate?, resolved? }` with return types `BeforeRollReturn`, `AfterRollReturn`, `AfterEvaluateReturn`. Returning a `ShortCircuitDecision` on a standalone `beforeRoll` or rolled `afterRoll`, or returning the wrong outcome family in `afterEvaluate`, throws `TypeError`.

### `D20TestResolver<TContext>`
- `new D20TestResolver(rng?)`: Uses `SystemRandom` by default.
- `resolver.register(interceptor)`: Registers an interceptor with optional finite `priority` (default `0`, higher runs first, ties by registration order). Returns an idempotent `Unsubscribe` callback.
- `await resolver.resolve(test, options?: ResolveOptions<TContext>)`: Runs `beforeRoll` → roll → `afterRoll` → `resolved` and returns `D20TestResult` (`ResolveOptions`: `{ interceptors?, rng? }`).
- `await resolver.resolveAgainst(test, target, options?: ResolveAgainstOptions<TContext>)`: Runs `beforeRoll` → roll (unless short-circuited) → `afterRoll` → evaluate → `afterEvaluate` → `resolved` and returns `TargetOutcome` (`ResolveAgainstOptions`: `{ interceptors?, rng?, evaluator? }`).
- `await resolver.resolveOpposed(initiator, opponent, options?: ResolveOptions<TContext>)`: Resolves unrolled sides sequentially (initiator then opponent, flipping short-circuit polarity if the opponent forces an outcome), then runs `afterEvaluate` → `resolved` and returns `OpposedOutcome`.

## Examples

```ts
import { D4, D8 } from "book-of-exalted-types/dice";
import {
  D20TestResolver,
  RerollFacesRule,
  RolledAfterRollEvent,
  RolledTargetOutcome,
  d20Test,
  type D20SelectionPolicy,
} from "book-of-exalted-types/d20-test";

const resolver = new D20TestResolver<{ actorId: string }>();

const stealth = d20Test({ actorId: "rogue-1" })
  .plus(4, "Dexterity")
  .plus(6, "Expertise")
  .plus(1, D4, "Guidance")
  .withAdvantage(3, "Elven Accuracy")
  .withFloor(10, "Reliable Talent")
  .withRerollRule(new RerollFacesRule([1], { source: "Halfling Luck" }));

const stealthResult = await resolver.resolve(stealth);

const unsubscribe = resolver.register({
  priority: 10,
  beforeRoll: (event) => {
    if (event.canShortCircuit && event.test.context.actorId === "blinded-guard") {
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
