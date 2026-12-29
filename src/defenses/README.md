# `book-of-exalted-types/defenses`

Immutable, serializable Hit Points and async defense resolution for 5th edition D&D (SRD 5.2.1).

## Imports

```ts
import {
  HitPoints,
  hitPoints,
  HitPointDamageEffect,
  DefenseResolver,
  DamageResolution,
  type HitPointsInit,
  type HitPointsOptions,
  type DefenseSubject,
  type ResolveDamageOptions,
} from "book-of-exalted-types/defenses";
```

## Public Interface

### `HitPoints`, `hitPoints()`, & `HitPointDamageEffect`
Immutable, JSON-serializable Hit Points value object.

- `HitPointDamageEffect`: Closed string enum with `NONE` (`"none"`), `DAMAGED` (`"damaged"`), and `DROPPED_TO_ZERO` (`"dropped-to-zero"`).
- `hitPoints(max: number, options?: HitPointsOptions): HitPoints`: Constructs a frozen `HitPoints` instance (`HitPointsOptions`: `{ readonly current?: number; readonly temporary?: number }`).
- `new HitPoints(init: HitPointsInit)`: Directly constructs a frozen `HitPoints` instance (`HitPointsInit`: `{ readonly baseMax: number; readonly maxReduction?: number; readonly current?: number; readonly temporary?: number }`). Validates `baseMax >= 1`, `maxReduction` in `0..baseMax`, `current` in `0..max`, and `temporary >= 0`.
- **Properties**: `baseMax`, `maxReduction`, `max` (derived `baseMax - maxReduction`), `current`, `temporary`, and `bloodied` (derived `current <= Math.floor(max / 2)`).

### `DefenseResolver<TContext>`, `DefenseSubject`, & `DamageResolution<TContext>`
Async resolution pipeline for applying `DamageResult` (from `book-of-exalted-types/damage`) to a target's Hit Points.

- `DefenseSubject`: `{ readonly hitPoints: HitPoints }`.
- `ResolveDamageOptions<TContext>`: `{ readonly context?: TContext }`.
- `new DefenseResolver<TContext>()`: Creates a resolver instance.
- `await resolver.resolveDamage(target: DefenseSubject, damage: DamageResult, options?: ResolveDamageOptions<TContext>): Promise<DamageResolution<TContext>>`: Absorbs damage with Temporary Hit Points first, then reduces `current` Hit Points.
- `DamageResolution<TContext>`: Frozen library-produced record exposing `previous`, `next`, `damage`, `temporaryAbsorbed`, `hitPointsLost`, `overflow`, `effect`, and `context`.

## Examples

```ts
import { D6, dice } from "book-of-exalted-types/dice";
import { DamageType, damage } from "book-of-exalted-types/damage";
import { DefenseResolver, HitPointDamageEffect, hitPoints } from "book-of-exalted-types/defenses";

const resolver = new DefenseResolver<{ readonly actorId: string }>();
const fighter = { hitPoints: hitPoints(40, { temporary: 6 }) };
const slash = damage(dice(2, D6).plus(4), DamageType.SLASHING).roll();

const outcome = await resolver.resolveDamage(fighter, slash, {
  context: { actorId: "fighter-1" },
});
outcome.temporaryAbsorbed;
outcome.hitPointsLost;
outcome.next.bloodied;
outcome.effect; // HitPointDamageEffect
```
