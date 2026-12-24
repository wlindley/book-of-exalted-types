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
- `test.withContext(nextContext)`: Returns a new `D20Test` with updated context metadata.

### `D20TestResult<TContext>` & `D20RollSlot`
- `result.slots`: Frozen `readonly D20RollSlot[]` tracking per-slot `steps` (`InitialD20Step`), `initialValue`, and `value`.
- `result.selectedSlotIndex` / `result.selectedSlot`: Selected d20 slot.
- `result.rawD20` / `result.effectiveD20` / `result.isNatural1` / `result.isNatural20` / `result.total` / `result.context`.

### `D20TestResolver<TContext>`
- `new D20TestResolver(rng?)`: Uses `SystemRandom` by default.
- `await resolver.resolve(test, options?)`: Rolls the test asynchronously and returns `D20TestResult`.

## Examples

```ts
import { D20TestResolver, d20Test } from "book-of-exalted-types/d20-test";

const resolver = new D20TestResolver();
const result = await resolver.resolve(d20Test({ actorId: "rogue-1" }));
result.rawD20;
result.total;
```
