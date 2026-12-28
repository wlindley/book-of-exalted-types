# `book-of-exalted-types/damage`

Damage types, damage tags, fluent damage pools, and rolled damage results for 5th edition D&D (SRD 5.2.1).

## Imports

```ts
import {
  DamageType,
  STANDARD_DAMAGE_TYPES,
  damageType,
  isStandardDamageType,
  DamageTag,
  STANDARD_DAMAGE_TAGS,
  damageTag,
  isStandardDamageTag,
  DamagePool,
  damage,
  DamageResult,
  type StandardDamageType,
  type CustomDamageType,
  type StandardDamageTag,
  type CustomDamageTag,
  type DamageComponent,
  type DamageComponentOptions,
  type DamageComponentFilter,
  type DamageReduction,
  type DamageComponentResult,
  type DamageReductionResult,
  type DamageResultFilter,
} from "book-of-exalted-types/damage";
```

## Public Interface

### `DamageType`, `STANDARD_DAMAGE_TYPES`, & `damageType()`
Branded string union representing the 13 standard SRD 5.2.1 damage types plus validated custom damage types.

- `DamageType`: Frozen constants `DamageType.ACID` through `DamageType.THUNDER`. Also exported as the `DamageType` union type (`StandardDamageType | CustomDamageType`). Both constants (`DamageType.FIRE`) and standard lowercase literals (`"fire"`) can be used directly; unbranded strings and `DamageTag` values are rejected at compile time.
- `STANDARD_DAMAGE_TYPES`: Frozen tuple of the 13 standard lowercase damage types: `"acid"`, `"bludgeoning"`, `"cold"`, `"fire"`, `"force"`, `"lightning"`, `"necrotic"`, `"piercing"`, `"poison"`, `"psychic"`, `"radiant"`, `"slashing"`, `"thunder"`.
- `StandardDamageType`: Union of the 13 standard string literals.
- `CustomDamageType`: Branded string type for custom damage types.
- `damageType(name: string): DamageType`: Trims, lowercases, and collapses internal whitespace to a single space in `name`, returning it as a `DamageType`. Throws `TypeError` if `name` is not a string or `RangeError` if empty after trimming.
- `isStandardDamageType(value: DamageType): value is StandardDamageType`: Type guard checking whether `value` is one of the 13 standard SRD 5.2.1 damage types.

### `DamageTag`, `STANDARD_DAMAGE_TAGS`, & `damageTag()`
Branded string union for tagging subsets of damage (for example, distinguishing weapon damage from other damage of the same type).

- `DamageTag`: Frozen constants `DamageTag.WEAPON`, `DamageTag.SPELL`, `DamageTag.UNARMED`, `DamageTag.MAGICAL`, `DamageTag.SILVERED`, `DamageTag.ADAMANTINE`, and `DamageTag.SNEAK_ATTACK` (`"sneak attack"`). Also exported as the `DamageTag` union type (`StandardDamageTag | CustomDamageTag`). Both constants (`DamageTag.SPELL`) and built-in literals (`"spell"`) can be used directly; unbranded strings and `DamageType` values are rejected at compile time.
- `STANDARD_DAMAGE_TAGS`: Frozen tuple of the 7 built-in lowercase damage tags: `"weapon"`, `"spell"`, `"unarmed"`, `"magical"`, `"silvered"`, `"adamantine"`, `"sneak attack"`.
- `StandardDamageTag`: Union of the 7 built-in tag literals.
- `CustomDamageTag`: Branded string type for custom damage tags.
- `damageTag(name: string): DamageTag`: Trims, lowercases, and collapses internal whitespace to a single space in `name`, returning it as a `DamageTag`. Throws `TypeError` if `name` is not a string or `RangeError` if empty after trimming.
- `isStandardDamageTag(value: DamageTag): value is StandardDamageTag`: Type guard checking whether `value` is one of the 7 built-in damage tags.

### `damage()` & `DamagePool`
Immutable fluent builder for multi-type, tagged damage rolls and untyped roll-level reductions.

- `damage()` / `damage(pool: DicePool, type: DamageType, options?: DamageComponentOptions)`: Creates an empty `DamagePool` or initializes one with a single component (`DamageComponentOptions`: `{ readonly tags?: readonly DamageTag[] }`, normalized and deduplicated in insertion order). Throws `TypeError` for partial calls, non-`DicePool` `pool`, non-string `type`, non-object `options`, non-array `tags`, or non-string tag elements, and `RangeError` for blank `type` or tag names.
- `new DamagePool(components?: readonly DamageComponent[], reductions?: readonly DamageReduction[])`: Directly constructs a deeply frozen `DamagePool`, validating `components`/`reductions`/`tags` arrays (including sparse holes), object entries, `DicePool` instances, and normalizing `type` and deduplicated `tags`. Throws `TypeError` for invalid types/shapes and `RangeError` for blank `type` or tag names.
- `pool.components: readonly DamageComponent[]`: Frozen list of `{ pool, type, tags }` entries in insertion order.
- `pool.reductions: readonly DamageReduction[]`: Frozen list of `{ pool }` untyped roll-level reductions in insertion order.
- `pool.plus(other: DamagePool): DamagePool`: Combines two `DamagePool`s, preserving all components and reductions in order.
- `pool.plus(dicePool: DicePool, type: DamageType, options?: DamageComponentOptions): DamagePool`: Appends a new damage component without merging into existing components of the same type/tags. Throws `TypeError` for non-`DicePool`, non-object `options`, or invalid `tags`/`type` types, and `RangeError` for blank `type` or tag names.
- `pool.minus(reduction: DicePool | number): DamagePool`: Appends an untyped roll-level reduction. Flat `0` is a no-op; negative or non-safe-integer flat values throw `RangeError`; non-number, non-`DicePool` values throw `TypeError`. `DicePool` reductions are evaluated at roll time (and may roll negative).
- `pool.doubleDice(filter?: DamageComponentFilter): DamagePool`: Returns a pool with positive dice doubled across all components, or only across components matching a `DamageTag` or `(component) => boolean` predicate. Flat modifiers, subtracted dice, and roll-level reductions are never doubled. Throws `RangeError` if doubling a matched component exceeds `Number.MAX_SAFE_INTEGER`.
- `pool.roll(rng?: RandomGenerator): DamageResult`: Rolls all components in order, then all reductions in order, using `rng` (defaults to `SystemRandom`).

### `DamageResult`
Immutable result representing rolled damage components and untyped roll-level reductions.

- `new DamageResult(components?: readonly DamageComponentResult[], reductions?: readonly DamageReductionResult[])`: Directly constructs a deeply frozen `DamageResult`, validating `components`/`reductions`/`tags` arrays (including sparse holes), object entries, `RollResult` instances, and normalizing `type` and deduplicated `tags`. Throws `TypeError` for invalid types/shapes (including non-string `type` or tag elements) and `RangeError` for blank `type` or tag names.
- `result.components: readonly DamageComponentResult[]`: Frozen list of `{ type, tags, roll }` entries in order. Individual component rolls are not clamped.
- `result.reductions: readonly DamageReductionResult[]`: Frozen list of `{ roll }` untyped roll-level reductions in order.
- `result.byType: ReadonlyMap<DamageType, number>`: Fresh map of each present `DamageType` to its summed total, clamped to `>= 0`.
- `result.totalOf(type: DamageType): number`: Clamped total for `type`, or `0` if absent.
- `result.reductionTotal: number`: Combined sum of all reduction rolls, floored at `0`.
- `result.total: number`: Grand total `Math.max(0, sum(byType.values()) - reductionTotal)`.
- `result.filter(filter: DamageResultFilter): DamageResult`: Returns a `DamageResult` containing only components matching a `DamageTag` or predicate `(component) => boolean`. Untyped `reductions` are dropped on the filtered result and per-type totals are clamped across the matched subset.

## Examples

```ts
import { D4, D6, D8, D10, dice } from "book-of-exalted-types/dice";
import {
  DamageType,
  DamageTag,
  STANDARD_DAMAGE_TYPES,
  STANDARD_DAMAGE_TAGS,
  damageType,
  damageTag,
  isStandardDamageType,
  damage,
} from "book-of-exalted-types/damage";

// Simple spell damage (using constants or string literals)
const fireball = damage(dice(8, D6), DamageType.FIRE, { tags: [DamageTag.SPELL] }).roll();
fireball.total;                     // sum of 8d6
fireball.totalOf(DamageType.FIRE);  // same
fireball.totalOf("cold");           // 0
isStandardDamageType(damageType("Fire")); // true

// Multi-type, tagged weapon attack combined with rider damage and roll-level reductions
const longsword = damage(dice(1, D8).plus(4), "slashing", {
  tags: ["weapon", "magical"],
});
const flameTongue = damage(dice(2, D6), "fire", { tags: ["weapon", "magical"] });
const sneakAttack = damage(dice(3, D6), "slashing", { tags: ["sneak attack"] });

const attack = longsword
  .plus(flameTongue)
  .plus(sneakAttack)
  .minus(dice(1, D8)) // e.g., Cutting Words
  .minus(5);          // e.g., flat damage reduction

// Whole-pool or selective dice doubling (modifiers and reductions are untouched)
const critAll = attack.doubleDice();
const critWeaponOnly = attack.doubleDice("weapon");
const critCustom = attack.doubleDice(
  (c) => c.type === "slashing" && !c.tags.includes("sneak attack"),
);

// Inspecting rolled results
const result = critAll.roll();
result.totalOf("slashing"); // max(0, longsword + sneakAttack)
result.totalOf("fire");     // max(0, flameTongue)
result.byType;              // ReadonlyMap<DamageType, number>
result.reductionTotal;      // max(0, cuttingWords + 5)
result.total;               // max(0, sum(byType) - reductionTotal)

// Composable tag / predicate filtering (drops untyped reductions)
const weaponOnly = result.filter("weapon");
weaponOnly.totalOf("slashing");
result.filter("weapon").filter((c) => c.tags.includes("magical"));

// Custom damage types and tags
const hellfire = damageType("Hellfire");
const cursed = damageTag("cursed");
const custom = damage(dice(2, D10).plus(3), hellfire, { tags: [cursed] }).roll();

// Enumerating standard values
STANDARD_DAMAGE_TYPES; // readonly ["acid", ..., "thunder"]
STANDARD_DAMAGE_TAGS;  // readonly ["weapon", ..., "sneak attack"]
```
