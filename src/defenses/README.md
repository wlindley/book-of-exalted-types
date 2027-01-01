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
  ZeroHpRule,
  HitPointDamageEffect,
  DefenseResolver,
  DamageResolution,
  HealResolution,
  TemporaryHpResolution,
  BeforeDefensesEvent,
  BeforeDamageEvent,
  BeforeZeroHpEvent,
  LeaveAtZeroHpDecision,
  KnockOutZeroHpDecision,
  DamageResolvedEvent,
  BeforeHealEvent,
  HealResolvedEvent,
  BeforeTemporaryHpEvent,
  TemporaryHpResolvedEvent,
  type DamageAdjustmentEntry,
  type DamageDefenseScope,
  type DamageDefenseOptions,
  type DamageDefenseEntry,
  type DamageDefensesInit,
  type DamageThreshold,
  type DefendedDamageComponent,
  type HitPointsInit,
  type HitPointsOptions,
  type ReduceMaxOptions,
  type DefenseSubject,
  type ResolveDamageOptions,
  type ResolveHealOptions,
  type ResolveTemporaryHpOptions,
  type DefenseInterceptor,
  type TemporaryHpDecision,
  type ZeroHpDecision,
} from "book-of-exalted-types/defenses";
```

## Public Interface

### `ALL_DAMAGE`, `DamageDefenses`, `damageDefenses()`, & `objectDefenses()`
Immutable, JSON-serializable damage defense configuration (using `DamageType` and `DamageTag` from `book-of-exalted-types/damage`).

- `ALL_DAMAGE`: Scope constant `"all"` applying to every damage type.
- `DamageDefenseScope`: `DamageType | typeof ALL_DAMAGE`.
- `damageDefenses()`: Returns the shared empty frozen `DamageDefenses` instance.
- `objectDefenses()`: Returns the shared frozen `DamageDefenses` instance with Immunity to Poison and Psychic damage.
- `new DamageDefenses(init: DamageDefensesInit)`: Constructs a deeply frozen `DamageDefenses` (`immunities`, `resistances`, `vulnerabilities`, `adjustments`, `damageThreshold`).
- `DamageDefenseOptions`: `{ readonly requireTags?: readonly DamageTag[]; readonly excludeTags?: readonly DamageTag[]; readonly source?: string }` (`requireTags` = AND, `excludeTags` = NOR; overlapping tags throw `RangeError`).
- `defenses.withImmunity(scope, sourceOrOptions?)` / `withResistance(scope, sourceOrOptions?)` / `withVulnerability(scope, sourceOrOptions?)`: Appends entries for a single `DamageDefenseScope` or array of scopes (`sourceOrOptions?: string | DamageDefenseOptions`; duplicate scopes are deduplicated; empty arrays return the same frozen instance).
- `defenses.plus(scope, value, sourceOrOptions?)` / `defenses.minus(scope, value, sourceOrOptions?)`: Appends a single-pool flat adjustment (`value` is a signed safe integer; `0` or empty scope array returns the same frozen instance).
- `defenses.withDamageThreshold(value, source?)` / `withoutDamageThreshold()`: Sets (safe integer `>= 1`; returns the same instance if unchanged) or clears an instance-level Damage Threshold.

### `DefendedDamage`
Library-produced frozen breakdown of a `DamageResult` after applying `DamageDefenses` in strict SRD 5.2.1 order: Stage 1 (`multiplier` per bucket → single-pool persistent `adjustments` and untyped `DamageResult.reductions` across non-immune buckets in insertion order, clamped `>= 0`) → Stage 2 Resistance (`Math.floor(n / 2)`) → Stage 3 Vulnerability (`n * 2`), with Immunity forcing `0` and Damage Threshold blocking when `0 < preThresholdTotal < threshold`.

- **Properties**: `input` (`DamageResult`), `components` (`readonly DefendedDamageComponent[]`), `damageThreshold` (`DamageThreshold | undefined`), derived `preThresholdTotal`, `thresholdBlocked`, `total`, `byType` (`ReadonlyMap<DamageType, number>`), and `totalOf(type)`.

### `HitPoints`, `hitPoints()`, `ZeroHpRule`, & `HitPointDamageEffect`
Immutable, JSON-serializable Hit Points value object.

- `ZeroHpRule`: Closed string enum with `DEATH_SAVES` (`"death-saves"`) and `INSTANT_DEATH` (`"instant-death"`).
- `HitPointDamageEffect`: Closed string enum with `NONE` (`"none"`), `DAMAGED` (`"damaged"`), `KNOCKED_OUT` (`"knocked-out"`), `DROPPED_TO_ZERO` (`"dropped-to-zero"`), `DAMAGED_AT_ZERO` (`"damaged-at-zero"`), and `INSTANT_DEATH` (`"instant-death"`).
- `hitPoints(max: number, options?: HitPointsOptions): HitPoints`: Constructs a frozen `HitPoints` instance (`HitPointsOptions`: `{ readonly current?: number; readonly temporary?: number; readonly zeroHpRule?: ZeroHpRule }`).
- `new HitPoints(init: HitPointsInit)`: Directly constructs a frozen `HitPoints` instance (`baseMax >= 1`, `maxReduction` in `0..baseMax`, `current` in `0..max`, `temporary >= 0`, `zeroHpRule` defaulting to `DEATH_SAVES`).
- **Properties**: `baseMax`, `maxReduction`, `max` (derived `baseMax - maxReduction`), `current`, `temporary`, `zeroHpRule`, and `bloodied` (derived `current <= Math.floor(max / 2)`).
- `hp.reduceMaxBy(amount, options?: ReduceMaxOptions): HitPoints`: Reduces `max` by `amount` (clamping `maxReduction` to `baseMax` and `current` to `max`, respecting optional `floor` without raising `max`).
- `hp.restoreMaxBy(amount: number): HitPoints`: Restores reduced HP maximum by `amount` (up to `baseMax`), preserving `current`.
- `hp.restoreFullMax(): HitPoints`: Restores HP maximum back to full `baseMax`, preserving `current`.
- `hp.clearTemporary(): HitPoints`: Clears Temporary Hit Points to `0`.

### `DefenseResolver<TContext>`, `DefenseSubject`, & `DamageResolution<TContext>`
Async resolution pipeline for evaluating `DamageDefenses` and applying `DamageResult` to a target's Hit Points.

- `DefenseSubject`: `{ readonly hitPoints: HitPoints; readonly damageDefenses?: DamageDefenses }`.
- `ResolveDamageOptions<TContext>`: `{ readonly multiplier?: number; readonly knockOut?: boolean; readonly zeroHpRule?: ZeroHpRule; readonly interceptors?: readonly DefenseInterceptor<TContext>[]; readonly context: TContext }` (`context` is required when `TContext` excludes `undefined`, optional otherwise).
- `new DefenseResolver<TContext>()`: Creates a resolver instance.
- `resolver.register(interceptor: DefenseInterceptor<TContext>): () => void`: Registers a priority-ordered async interceptor (higher `priority` runs first, ties by registration order; returns an idempotent unsubscribe callback).
- `await resolver.resolveDamage(target, damage, options?)`: Runs `beforeDefenses` → `DamageDefenses` evaluation → `beforeDamage` → `beforeZeroHp` (when positive damage drops `current` from `> 0` to `0`) → HP update → `damageResolved`.
- `await resolver.resolveHeal(target, amount, options?: ResolveHealOptions<TContext>)`: Runs `beforeHeal` → caps healing at `max` without affecting Temporary HP → `healResolved`, returning a frozen `HealResolution<TContext>` (`previous`, `next`, `amount`, `healed`, `revived`, `context`).
- `await resolver.resolveTemporaryHp(target, amount, options?: ResolveTemporaryHpOptions<TContext>)`: Runs `beforeTemporaryHp` (defaults to keep-higher unless `replace: true` or overridden by an interceptor; never revives from `0` HP) → `temporaryHpResolved`, returning a frozen `TemporaryHpResolution<TContext>` (`previous`, `next`, `amount`, `replaced`, `context`).
- `DamageResolution<TContext>`: Frozen library-produced record exposing `defended`, `previous`, `next`, `damage`, `temporaryAbsorbed`, `hitPointsLost`, `overflow`, `effect`, and `context`.

### Lifecycle Events & `DefenseInterceptor<TContext>`
- `BeforeDefensesEvent<TContext>`: `hitPoints`, `defenses`, `damage`, `multiplier`, `context`, with immutable `withDefenses`, `withDamage`, and `withMultiplier`.
- `BeforeDamageEvent<TContext>`: `hitPoints`, `defended`, `amount`, `context`, with immutable `withAmount`.
- `BeforeZeroHpEvent<TContext>` & `ZeroHpDecision`: `hitPoints`, `damage`, `overflow`, `massiveDamage`, `zeroHpRule`, `context`, with `leaveAt(hitPoints, source?)` producing a `LeaveAtZeroHpDecision` (`kind: "leave-at"`, `hitPoints`, `source?`) and `knockOut(source?)` producing a `KnockOutZeroHpDecision` (`kind: "knock-out"`, `source?`), combined as `ZeroHpDecision = LeaveAtZeroHpDecision | KnockOutZeroHpDecision`.
- `DamageResolvedEvent<TContext>`: `outcome` (`DamageResolution<TContext>`) and `context`.
- `BeforeHealEvent<TContext>` & `HealResolvedEvent<TContext>`: `withAmount(amount, source?)` before healing and `outcome` (`HealResolution<TContext>`) after.
- `BeforeTemporaryHpEvent<TContext>` & `TemporaryHpResolvedEvent<TContext>`: `decision` (`TemporaryHpDecision`: `"keep" | "replace"`), `withAmount(amount, source?)`, `replace(source?)`, `keep(source?)`, and `outcome` (`TemporaryHpResolution<TContext>`).
- `DefenseInterceptor<TContext>`: `{ priority?, beforeDefenses?, beforeDamage?, beforeZeroHp?, damageResolved?, beforeHeal?, healResolved?, beforeTemporaryHp?, temporaryHpResolved? }`.

## Examples

```ts
import { D6, dice } from "book-of-exalted-types/dice";
import { DamageType, damage } from "book-of-exalted-types/damage";
import {
  ALL_DAMAGE,
  DefenseResolver,
  damageDefenses,
  hitPoints,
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
