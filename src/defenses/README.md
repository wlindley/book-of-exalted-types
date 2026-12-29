# `book-of-exalted-types/defenses`

Immutable, serializable Hit Points, damage defenses, and async defense resolution for 5th edition D&D (SRD 5.2.1).

## Imports

```ts
import {
  ALL_DAMAGE,
  DamageDefenses,
  damageDefenses,
  objectDefenses,
  DefendedDamage,
  HitPoints,
  hitPoints,
  HitPointDamageEffect,
  DefenseResolver,
  DamageResolution,
  type DamageDefenseScope,
  type DamageDefenseOptions,
  type DamageDefenseEntry,
  type DamageDefensesInit,
  type DefendedDamageComponent,
  type HitPointsInit,
  type HitPointsOptions,
  type DefenseSubject,
  type ResolveDamageOptions,
} from "book-of-exalted-types/defenses";
```

## Public Interface

### `ALL_DAMAGE`, `DamageDefenses`, `damageDefenses()`, & `objectDefenses()`
Immutable, JSON-serializable damage defense configuration (using `DamageType` from `book-of-exalted-types/damage`).

- `ALL_DAMAGE`: Scope constant `"all"` applying to every damage type.
- `DamageDefenseScope`: `DamageType | typeof ALL_DAMAGE`.
- `damageDefenses()`: Returns the shared empty frozen `DamageDefenses` instance.
- `objectDefenses()`: Returns the shared frozen `DamageDefenses` instance with Immunity to Poison and Psychic damage.
- `new DamageDefenses(init?: DamageDefensesInit)`: Constructs a deeply frozen `DamageDefenses` (`DamageDefensesInit`: `{ readonly immunities?: readonly DamageDefenseEntry[]; readonly resistances?: readonly DamageDefenseEntry[]; readonly vulnerabilities?: readonly DamageDefenseEntry[] }`).
- `defenses.withImmunity(scope, options?)` / `withResistance(scope, options?)` / `withVulnerability(scope, options?)`: Appends entries for a single `DamageDefenseScope` or an array of unique scopes (`DamageDefenseOptions`: `{ readonly source?: string }`). Empty arrays return the same frozen instance; duplicate scopes in an array throw `RangeError`.

### `DefendedDamage`
Library-produced frozen breakdown of a `DamageResult` after applying `DamageDefenses` in strict SRD 5.2.1 order (Immunity forces `0`; untyped reductions apply across non-immune types in insertion order before Resistance `Math.floor(n / 2)`, then Vulnerability `n * 2`).

- **Properties**: `input` (`DamageResult`), `components` (`readonly DefendedDamageComponent[]`), derived `byType` (`ReadonlyMap<DamageType, number>`), `totalOf(type)`, and derived `total`.

### `HitPoints`, `hitPoints()`, & `HitPointDamageEffect`
Immutable, JSON-serializable Hit Points value object.

- `HitPointDamageEffect`: Closed string enum with `NONE` (`"none"`), `DAMAGED` (`"damaged"`), and `DROPPED_TO_ZERO` (`"dropped-to-zero"`).
- `hitPoints(max: number, options?: HitPointsOptions): HitPoints`: Constructs a frozen `HitPoints` instance (`HitPointsOptions`: `{ readonly current?: number; readonly temporary?: number }`).
- `new HitPoints(init: HitPointsInit)`: Directly constructs a frozen `HitPoints` instance (`HitPointsInit`: `{ readonly baseMax: number; readonly maxReduction?: number; readonly current?: number; readonly temporary?: number }`). Validates `baseMax >= 1`, `maxReduction` in `0..baseMax`, `current` in `0..max`, and `temporary >= 0`.
- **Properties**: `baseMax`, `maxReduction`, `max` (derived `baseMax - maxReduction`), `current`, `temporary`, and `bloodied` (derived `current <= Math.floor(max / 2)`).

### `DefenseResolver<TContext>`, `DefenseSubject`, & `DamageResolution<TContext>`
Async resolution pipeline for evaluating `DamageDefenses` and applying `DamageResult` to a target's Hit Points.

- `DefenseSubject`: `{ readonly hitPoints: HitPoints; readonly damageDefenses?: DamageDefenses }`.
- `ResolveDamageOptions<TContext>`: `{ readonly context?: TContext }`.
- `new DefenseResolver<TContext>()`: Creates a resolver instance.
- `await resolver.resolveDamage(target, damage, options?)`: Evaluates `target.damageDefenses`, absorbs damage with Temporary Hit Points first, and reduces `current` Hit Points.
- `DamageResolution<TContext>`: Frozen library-produced record exposing `defended`, `previous`, `next`, `damage`, `temporaryAbsorbed`, `hitPointsLost`, `overflow`, `effect`, and `context`.

## Examples

```ts
import { D6, dice } from "book-of-exalted-types/dice";
import { DamageType, damage } from "book-of-exalted-types/damage";
import {
  ALL_DAMAGE,
  DefenseResolver,
  damageDefenses,
  hitPoints,
  objectDefenses,
} from "book-of-exalted-types/defenses";

const resolver = new DefenseResolver<{ readonly actorId: string }>();
const target = {
  hitPoints: hitPoints(40, { temporary: 6 }),
  damageDefenses: damageDefenses()
    .withResistance(ALL_DAMAGE)
    .withVulnerability(DamageType.FIRE),
};
const fireHit = damage(dice(4, D6), DamageType.FIRE).roll();

const outcome = await resolver.resolveDamage(target, fireHit, {
  context: { actorId: "creature-1" },
});
outcome.defended.total;
outcome.next.current;
```
