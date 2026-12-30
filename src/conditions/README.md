# `book-of-exalted-types/conditions`

Immutable, serializable D&D 5e (SRD 5.2.1) conditions.

## Imports

```ts
import {
  Condition,
  STANDARD_CONDITIONS,
  condition,
  isStandardCondition,
  Conditions,
  conditions,
  type StandardCondition,
  type CustomCondition,
  type NonExhaustionCondition,
  type ConditionEntryOptions,
  type ConditionEntry,
  type ConditionImmunityEntry,
  type ConditionsInit,
} from "book-of-exalted-types/conditions";
```

## Public Interface

### `Condition`, `STANDARD_CONDITIONS`, & `condition()`
Branded string union covering all 15 SRD 5.2.1 standard conditions plus custom conditions.

- `Condition`: Frozen constants `BLINDED`, `CHARMED`, `DEAFENED`, `EXHAUSTION`, `FRIGHTENED`, `GRAPPLED`, `INCAPACITATED`, `INVISIBLE`, `PARALYZED`, `PETRIFIED`, `POISONED`, `PRONE`, `RESTRAINED`, `STUNNED`, and `UNCONSCIOUS`. Also exported as the `Condition` union type (`StandardCondition | CustomCondition`).
- `STANDARD_CONDITIONS`: Frozen tuple of all 15 `StandardCondition` literals.
- `NonExhaustionCondition`: `Exclude<Condition, typeof Condition.EXHAUSTION>` preventing `Condition.EXHAUSTION` from being stored as a regular condition entry at compile time.
- `condition(name: string): Condition`: Trims, lowercases, and collapses internal whitespace to a single space in `name`. Throws `RangeError` if empty after trimming.
- `isStandardCondition(value: Condition): value is StandardCondition`: Type guard checking whether `value` is one of the 15 SRD 5.2.1 conditions.

### `Conditions` & `conditions()`
Immutable, JSON-serializable condition and immunity state for a creature.

- `conditions()`: Returns the shared empty frozen `Conditions` instance.
- `new Conditions(init?: ConditionsInit)`: Constructs a deeply frozen `Conditions` instance (`entries`, `immunities`), deduplicating entries, validating non-empty `originId`, and enforcing SRD 5.2.1's `Unconscious` → `Prone` invariant (ensuring `Prone` is present whenever `Unconscious` is active and not immune to `Prone`).
- `state.entries: readonly ConditionEntry[]`: Frozen list of `{ condition, source?, originId? }` entries.
- `state.immunities: readonly ConditionImmunityEntry[]`: Frozen list of `{ condition, source? }` immunity entries.
- `state.effectiveConditions: readonly Condition[]`: Derived frozen list of active, non-suppressed conditions including implied `Incapacitated` (from `Paralyzed`, `Petrified`, `Stunned`, or `Unconscious`).
- `state.isImmuneTo(target: Condition): boolean`: Returns `true` for explicit immunities and dynamically for `Condition.POISONED` while `Condition.PETRIFIED` is active.
- `state.has(target: Condition): boolean`: Returns `true` when `target` is active (including implied `Incapacitated`) and not suppressed by immunity.
- `state.withCondition(target: NonExhaustionCondition, options?: ConditionEntryOptions): Conditions`: Appends a condition entry (no-op returning the same frozen instance if immune or an identical entry already exists).
- `state.withoutCondition(target: NonExhaustionCondition, options?: ConditionEntryOptions): Conditions`: Removes entries matching `target` (and optional `source` / `originId` filters), keeping `Prone` intact while `Unconscious` (unless immune to `Prone`).
- `state.withImmunity(target: Condition | readonly Condition[], source?: string): Conditions`: Adds immunity to one or more conditions without stripping existing entries.
- `state.withoutImmunity(target: Condition | readonly Condition[], source?: string): Conditions`: Removes matching immunities (automatically applying `Prone` if `Prone` immunity ends while `Unconscious`).

## Examples

```ts
import { Condition, Conditions, conditions } from "book-of-exalted-types/conditions";

let hero = conditions()
  .withCondition(Condition.FRIGHTENED, { source: "Frightful Presence", originId: "dragon-1" })
  .withCondition(Condition.UNCONSCIOUS, { source: "Sleep" });

hero.has(Condition.INCAPACITATED); // true
hero.has(Condition.PRONE); // true

hero = hero.withoutCondition(Condition.UNCONSCIOUS);
hero.has(Condition.PRONE); // true (remains Prone after Unconscious ends)

const restored = new Conditions(JSON.parse(JSON.stringify(hero)));
```
