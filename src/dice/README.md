# `book-of-exalted-types/dice`

Dice rolling primitives and random number generation for 5th edition D&D.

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
  SystemRandom,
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

### `RandomGenerator` & `SystemRandom`
- `RandomGenerator`: Interface with `nextInt(min: number, max: number): number` returning an integer in `[min, max]` inclusive.
- `SystemRandom`: Default `RandomGenerator` backed by `Math.random()`. Validates that `min` and `max` are safe integers with `min <= max` and a safe integer span.

## Examples

```ts
import { D20, Die, type RandomGenerator } from "book-of-exalted-types/dice";

const attack = D20.roll();
const weird = new Die(7).roll();

const fakeRng: RandomGenerator = { nextInt: () => 5 };
const deterministic = new Die(7).roll(fakeRng); // 5
```
