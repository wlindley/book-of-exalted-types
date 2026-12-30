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
Immutable, JSON-serializable condition state for a creature.

- `conditions()`: Returns the shared empty frozen `Conditions` instance.
- `new Conditions(init?: ConditionsInit)`: Constructs a deeply frozen `Conditions` instance (`entries`), deduplicating entries, validating non-empty `originId`, and enforcing SRD 5.2.1's `Unconscious` → `Prone` invariant (ensuring `Prone` is present whenever `Unconscious` is active).
- `state.entries: readonly ConditionEntry[]`: Frozen list of `{ condition, source?, originId? }` entries.
- `state.effectiveConditions: readonly Condition[]`: Derived frozen list of active conditions including implied `Incapacitated` (from `Paralyzed`, `Petrified`, `Stunned`, or `Unconscious`).
- `state.has(target: Condition): boolean`: Returns `true` when `target` is active (including implied `Incapacitated`).
- `state.withCondition(target: NonExhaustionCondition, options?: ConditionEntryOptions): Conditions`: Appends a condition entry (no-op returning the same frozen instance if an identical entry already exists).
- `state.withoutCondition(target: NonExhaustionCondition, options?: ConditionEntryOptions): Conditions`: Removes entries matching `target` (and optional `source` / `originId` filters), keeping `Prone` intact while `Unconscious`.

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
