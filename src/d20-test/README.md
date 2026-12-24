# `book-of-exalted-types/d20-test`

Immutable, serializable D20 Test specifications, results, and async resolution for 5th edition D&D (SRD 5.2.1).

## Imports

```ts
import {
  D20RollSlot,
  D20Test,
  D20TestResolver,
  D20TestResult,
  InitialD20Step,
  d20Test,
} from "book-of-exalted-types/d20-test";
```

## Public Interface

### `d20Test()` & `D20Test<TContext>`
- `d20Test()` / `d20Test(context)`: Creates an immutable `D20Test` with optional caller-defined `context`.
- `test.plus(modifier, source?)` / `test.minus(modifier, source?)`: Adds or subtracts a flat integer modifier with an optional `source` label (`0` is a no-op).
- `test.plus(count, die, source?)` / `test.minus(count, die, source?)`: Adds or subtracts bonus/penalty dice with an optional `source` label (`0` is a no-op).
- `test.withAdvantage(source?)` / `test.withAdvantage(count, source?)`: Adds an advantage source (default `count = 2`, max-wins per side).
- `test.withDisadvantage(source?)` / `test.withDisadvantage(count, source?)`: Adds a disadvantage source; any advantage plus any disadvantage cancels to 1d20 while retaining both source lists.
- `test.withSelectionPolicy(policy)`: Overrides advantage/disadvantage with a custom `D20SelectionPolicy` (`{ dieCount, selectSlot(values) }`).
- `test.withFloor(minValue, source?)`: Sets a minimum d20 floor (`1–20`, e.g., Reliable Talent `10`); multiple floors resolve to the highest `minValue`.
- `test.withRerollRule(rule)`: Registers an automatic pre-roll `D20RerollRule` (e.g., `new RerollFacesRule([1], { source: "Halfling Luck" })`).
- `test.withFixedD20(value, source?)`: Sets a predetermined d20 face (`1–20`, e.g., Portent), bypassing d20 RNG and automatic reroll rules.
- `test.withContext(nextContext)`: Returns a new `D20Test` with updated context metadata.

### `D20TestResult<TContext>` & `D20RollSlot`
- `result.slots`: Frozen `readonly D20RollSlot[]` tracking per-slot `steps` (`InitialD20Step`, `RerollD20Step`, `ReplacedD20Step`), `initialValue`, `value`, `wasRerolled`, and `wasReplaced`.
- `result.selectedSlotIndex` / `result.selectedSlot`: Selected d20 slot.
- `result.rawD20` / `result.effectiveD20` / `result.isFloorApplied` / `result.isNatural1` / `result.isNatural20` / `result.modifiers` / `result.modifierTotal` / `result.total` / `result.context`.
- `result.plus(modifier, source?)` / `result.minus(modifier, source?)`: Returns a new result with a flat post-roll modifier.
- `result.plus(count, die, options?)` / `result.minus(count, die, options?)`: Rolls and appends a post-roll dice modifier (`options?: { rng?, source? }`).
- `result.rerollDie(slotIndex, options?)` / `result.replaceDie(slotIndex, value, source?)` / `result.rerollAll(options?)`: Post-roll immutable d20 transforms preserving audit history.

### `D20TestResolver<TContext>`
- `new D20TestResolver(rng?)`: Uses `SystemRandom` by default.
- `await resolver.resolve(test, options?)`: Rolls the test asynchronously and returns `D20TestResult`.
- `await resolver.resolveAgainst(test, target, options?)`: Evaluates the test against a target number (`DC`/`AC`), defaulting to meet-or-beat (`total >= target`) with an optional custom `TargetOutcomeEvaluator`.
- `await resolver.resolveOpposed(initiator, opponent, options?)`: Resolves an opposed check (ties favor the initiator) accepting unrolled `D20Test`s and already-rolled `D20TestResult`s in any combination.

### Target & Opposed Outcomes
- `RolledTargetOutcome` (extends `TargetTestOutcome` / `D20TestOutcome`): exposes `rolled`, `result`, `target`, `margin`, `naturalSucceeded`, `succeeded`, `override`, `withResult(result)`, and `withOverride(succeeded, source?)`.
- `RolledOpposedOutcome` (extends `OpposedTestOutcome` / `D20TestOutcome`): exposes `rolled`, `initiator`, `opponent`, `margin`, `isInitiatorPreRolled`, `isOpponentPreRolled`, `withInitiator(result)`, `withOpponent(result)`, and `withOverride(succeeded, source?)`.

## Examples

```ts
import { D4 } from "book-of-exalted-types/dice";
import { D20TestResolver, d20Test } from "book-of-exalted-types/d20-test";

const resolver = new D20TestResolver();
const test = d20Test({ actorId: "rogue-1" })
  .plus(5, "Dexterity")
  .plus(1, D4, "Guidance")
  .minus(1, D4, "Bane");
const result = await resolver.resolve(test);
result.modifierTotal;
result.total;
```
