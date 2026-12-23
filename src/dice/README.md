# `book-of-exalted-types/dice`

Fluent dice rolling and random number generation for 5th edition D&D.

## Imports

```ts
import {
  Die,
  D4,
  D6,
  D8,
  D10,
  D12,
  D20,
  D100,
  DicePool,
  dice,
  RollResult,
  SystemRandom,
  type DiceGroupResult,
  type RandomGenerator,
} from "book-of-exalted-types/dice";
```

## Public Interface

### `Die`
Immutable value object representing a die with a positive safe-integer face count (`sides >= 1`).

- `new Die(sides: number)`: Creates a die with `sides` faces. Throws `RangeError` if `sides` is not a positive safe integer.
- `die.sides: number`: Number of faces on the die.
- `die.roll(rng?: RandomGenerator): number`: Rolls the die using `rng` (defaults to `SystemRandom`) and returns an integer in `[1, sides]`. Throws `RangeError` if `rng` returns a value outside `[1, sides]`.

### Standard Polyhedral Constants
Pre-constructed `Die` instances for standard D&D dice: `D4`, `D6`, `D8`, `D10`, `D12`, `D20`, `D100`.

### `dice()` & `DicePool`
Immutable fluent builder for rolling groups of dice, mixed dice, and static modifiers.

- `dice()` / `dice(count: number, die: Die)`: Creates an empty `DicePool` or one initialized with `count` dice. `count === 0` is a no-op; negative or non-safe-integer `count` throws `RangeError`.
- `pool.plus(count: number, die: Die): DicePool`: Returns a new pool with `count` dice added (`0` is a no-op).
- `pool.plus(modifier: number): DicePool`: Returns a new pool with a static integer modifier added (positive or negative; `0` is a no-op).
- `pool.minus(modifier: number): DicePool`: Returns a new pool with a static integer modifier subtracted (`0` is a no-op).
- `pool.roll(rng?: RandomGenerator): RollResult`: Evaluates all dice and modifiers using `rng` (defaults to `SystemRandom`). Empty pools return `total === 0`.

### `RollResult` & `DiceGroupResult`
Immutable result of rolling a `DicePool`.

- `result.groups: readonly DiceGroupResult[]`: Frozen list of `{ die, rolls }` for each rolled dice group.
- `result.modifiers: readonly number[]`: Frozen list of applied non-zero static modifiers.
- `result.diceTotal: number`: Computed sum of all rolled die values.
- `result.modifierTotal: number`: Computed sum of all modifiers.
- `result.total: number`: Computed `diceTotal + modifierTotal`.

### `RandomGenerator` & `SystemRandom`
- `RandomGenerator`: Interface with `nextInt(min: number, max: number): number` returning an integer in `[min, max]` inclusive.
- `SystemRandom`: Default `RandomGenerator` backed by `Math.random()`. Validates that `min` and `max` are safe integers with `min <= max` and a safe integer span.

## Examples

```ts
import {
  D4,
  D6,
  D8,
  D20,
  Die,
  dice,
  type RandomGenerator,
} from "book-of-exalted-types/dice";

// Individual die (standard or arbitrary face count)
const attack = D20.roll();
const weird = new Die(7).roll();

// Group of dice
const fireball = dice(8, D6).roll();

// Mixed dice with positive and negative modifiers
const damage = dice(2, D8)
  .plus(1, D4)
  .plus(2, new Die(3))
  .plus(4)
  .minus(1)
  .roll();

damage.total;         // diceTotal + modifierTotal
damage.diceTotal;     // sum of rolled dice
damage.modifierTotal; // sum of modifiers (3)
damage.groups;        // [{ die: D8, rolls: [...] }, ...]
damage.modifiers;     // [4, -1]

// Reusable immutable pool
const greatsword = dice(2, D6).plus(4);
const hit1 = greatsword.roll();
const hit2 = greatsword.plus(2).roll(); // greatsword is unchanged

// Deterministic test with a minimal hand-written fake RNG
const rolls = [5, 2, 3];
let i = 0;
const fakeRng: RandomGenerator = { nextInt: () => rolls[i++]! };
const result = dice(2, D6).plus(1, D4).minus(1).roll(fakeRng); // result.total === 9
```
