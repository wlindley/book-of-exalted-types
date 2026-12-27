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
  type DiceGroup,
  type DiceGroupResult,
  type RandomGenerator,
} from "book-of-exalted-types/dice";
```

## Public Interface

### `Die`
Immutable value object representing a die with a positive safe-integer face count (`sides >= 1`).

- `new Die(sides: number)`: Creates a die with `sides` faces. Throws `RangeError` if `sides` is not a positive safe integer.
- `die.sides: number`: Number of faces on the die.
- `die.roll(rng?: RandomGenerator): number`: Rolls the die using `rng` (defaults to `SystemRandom`) and returns an integer in `[1, sides]`. Throws `RangeError` if `rng` returns a value that is not a safe integer in `[1, sides]`.

### Standard Polyhedral Constants
Pre-constructed `Die` instances for standard D&D dice: `D4`, `D6`, `D8`, `D10`, `D12`, `D20`, `D100`.

### `dice()` & `DicePool`
Immutable, serializable fluent builder for rolling groups of dice, mixed dice, and static modifiers.

- `dice()` / `dice(count: number, die: Die)`: Creates an empty `DicePool` or one initialized with `count` dice. `count === 0` is a no-op (after validating `die`); negative or non-safe-integer `count` throws `RangeError`, and a missing or non-`Die` second argument throws `TypeError`.
- `new DicePool(groups?: readonly DiceGroup[], modifiers?: readonly number[])`: Directly constructs a deeply frozen `DicePool` from `{ count, die, sign }` groups (`count >= 1`, `die instanceof Die`, `sign` in `{1, -1}`) and safe-integer modifiers (stripping `0` entries). Throws `TypeError` for non-array `groups`/`modifiers`, non-object/sparse group entries, or non-`Die` values, and `RangeError` for invalid `count`, `sign`, or non-safe-integer modifiers.
- `pool.groups: readonly DiceGroup[]`: Frozen list of `{ count, die, sign }` dice groups in insertion order.
- `pool.modifiers: readonly number[]`: Frozen list of non-zero static integer modifiers in insertion order.
- `pool.plus(count: number, die: Die): DicePool`: Returns a new pool with `count` dice added (`0` is a no-op after validating `die`; negative or non-safe-integer `count` throws `RangeError`; non-`Die` throws `TypeError`).
- `pool.plus(modifier: number): DicePool`: Returns a new pool with a static integer modifier added (positive or negative; `0` is a no-op; non-safe-integer throws `RangeError`).
- `pool.minus(count: number, die: Die): DicePool`: Returns a new pool with `count` dice subtracted (`0` is a no-op after validating `die`; negative or non-safe-integer `count` throws `RangeError`; non-`Die` throws `TypeError`).
- `pool.minus(modifier: number): DicePool`: Returns a new pool with a static integer modifier subtracted (`0` is a no-op; non-safe-integer throws `RangeError`).
- `pool.doubleDice(): DicePool`: Returns a new pool with each positive dice group's count doubled (or the same frozen pool when no positive dice groups exist), leaving subtracted dice and flat modifiers untouched. Throws `RangeError` if a doubled count exceeds `Number.MAX_SAFE_INTEGER`.
- `pool.roll(rng?: RandomGenerator): RollResult`: Evaluates all dice and modifiers using `rng` (defaults to `SystemRandom`). Empty pools return `total === 0`.

### `RollResult` & `DiceGroupResult`
Immutable result of rolling a `DicePool`.

- `new RollResult(groups?: readonly DiceGroupResult[], modifiers?: readonly number[])`: Directly constructs a deeply frozen `RollResult`, validating each group (`die instanceof Die`, non-empty `rolls` array in `[1, die.sides]`, `sign` in `{1, -1}`) and safe-integer modifiers (stripping `0` entries). Throws `TypeError` for non-array `groups`/`rolls`/`modifiers`, non-object/sparse group entries, or non-`Die` values, and `RangeError` for empty/out-of-range/non-integer rolls, invalid `sign`, or non-safe-integer modifiers.
- `result.groups: readonly DiceGroupResult[]`: Frozen list of `{ die, rolls, sign }` (`sign` is `1` for added dice or `-1` for subtracted dice; values in `rolls` are always positive `[1, die.sides]`).
- `result.modifiers: readonly number[]`: Frozen list of applied non-zero static modifiers.
- `result.diceTotal: number`: Computed signed sum of all rolled die values (`sign * sum(rolls)` per group).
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

// Mixed dice with positive/negative modifiers and subtracted dice
const damage = dice(2, D8)
  .plus(1, D4)
  .plus(2, new Die(3))
  .minus(1, D6)
  .plus(4)
  .minus(1)
  .roll();

damage.total;         // diceTotal + modifierTotal
damage.diceTotal;     // signed sum of rolled dice
damage.modifierTotal; // sum of modifiers (3)
damage.groups;        // [{ die: D8, rolls: [...], sign: 1 }, ..., { die: D6, rolls: [...], sign: -1 }]
damage.modifiers;     // [4, -1]

// Doubling positive dice (leaves subtracted dice and modifiers untouched)
const greatsword = dice(2, D6).plus(4);
const normalHit = greatsword.roll();
const critHit = greatsword.doubleDice().roll(); // rolls 4d6 + 4; greatsword is unchanged

// Deterministic test with a minimal hand-written fake RNG
const rolls = [5, 2, 3];
let i = 0;
const fakeRng: RandomGenerator = { nextInt: () => rolls[i++]! };
const result = dice(2, D6).plus(1, D4).minus(1).roll(fakeRng); // result.total === 9
```
