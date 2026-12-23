# `book-of-exalted-types/damage`

Damage types, tags, and rolled damage results for 5th edition D&D (SRD 5.2.1).

## Imports

```ts
import {
  STANDARD_DAMAGE_TYPES,
  STANDARD_DAMAGE_TAGS,
  damageType,
  damageTag,
  DamageResult,
  type StandardDamageType,
  type CustomDamageType,
  type DamageType,
  type StandardDamageTag,
  type CustomDamageTag,
  type DamageTag,
  type DamageComponentResult,
  type DamageReductionResult,
  type DamageResultFilter,
} from "book-of-exalted-types/damage";
```

## Public Interface

### `DamageType` & `damageType()`
Branded string union representing the 13 standard SRD 5.2.1 damage types plus validated custom damage types.

- `STANDARD_DAMAGE_TYPES`: Frozen tuple of the 13 standard lowercase damage types: `"acid"`, `"bludgeoning"`, `"cold"`, `"fire"`, `"force"`, `"lightning"`, `"necrotic"`, `"piercing"`, `"poison"`, `"psychic"`, `"radiant"`, `"slashing"`, `"thunder"`.
- `StandardDamageType`: Union of the 13 standard string literals.
- `CustomDamageType`: Branded string type for custom damage types.
- `DamageType`: `StandardDamageType | CustomDamageType`. Standard literals can be used directly; unbranded strings and `DamageTag` values are rejected at compile time.
- `damageType(name: string): DamageType`: Trims and lowercases `name` and returns it as a `DamageType`. Throws `RangeError` if `name` is empty after trimming.

### `DamageTag` & `damageTag()`
Branded string union for tagging subsets of damage (for example, distinguishing weapon damage from other damage of the same type).

- `STANDARD_DAMAGE_TAGS`: Frozen tuple of the 7 built-in lowercase damage tags: `"weapon"`, `"spell"`, `"unarmed"`, `"magical"`, `"silvered"`, `"adamantine"`, `"sneak-attack"`.
- `StandardDamageTag`: Union of the 7 built-in tag literals.
- `CustomDamageTag`: Branded string type for custom damage tags.
- `DamageTag`: `StandardDamageTag | CustomDamageTag`. Built-in literals can be used directly; unbranded strings and `DamageType` values are rejected at compile time.
- `damageTag(name: string): DamageTag`: Trims and lowercases `name` and returns it as a `DamageTag`. Throws `RangeError` if `name` is empty after trimming.

### `DamageResult`
Immutable result representing rolled damage components and untyped roll-level reductions.

- `new DamageResult(components: readonly DamageComponentResult[], reductions?: readonly DamageReductionResult[])`: Defensively copies and freezes components (deduplicating `tags` in insertion order) and reductions.
- `result.components: readonly DamageComponentResult[]`: Frozen list of `{ type, tags, roll }` entries in order. Individual component rolls are not clamped.
- `result.reductions: readonly DamageReductionResult[]`: Frozen list of `{ roll }` untyped roll-level reductions in order.
- `result.byType: ReadonlyMap<DamageType, number>`: Fresh map of each present `DamageType` to its summed total, clamped to `>= 0`.
- `result.totalOf(type: DamageType): number`: Clamped total for `type`, or `0` if absent.
- `result.reductionTotal: number`: Combined sum of all reduction rolls, floored at `0`.
- `result.total: number`: Grand total `Math.max(0, sum(byType.values()) - reductionTotal)`.
- `result.filter(filter: DamageResultFilter): DamageResult`: Returns a `DamageResult` containing only components matching a `DamageTag` or predicate `(component) => boolean`. Untyped `reductions` are dropped on the filtered result and per-type totals are clamped across the matched subset.

## Examples

```ts
import { D4, D6, D8, dice } from "book-of-exalted-types/dice";
import {
  STANDARD_DAMAGE_TYPES,
  STANDARD_DAMAGE_TAGS,
  damageType,
  damageTag,
  DamageResult,
  type DamageType,
  type DamageTag,
} from "book-of-exalted-types/damage";

// Standard literals work directly
const slash: DamageType = "slashing";
const weapon: DamageTag = "weapon";
const sneak: DamageTag = "sneak-attack";

// Custom types and tags are normalized (trimmed and lowercased)
const hellfire: DamageType = damageType("Hellfire"); // "hellfire"
const hex: DamageTag = damageTag("  Hex  ");         // "hex"

// Normalized standard names equal their literal counterparts
damageType("Fire") === "fire";       // true
damageTag("WEAPON") === "weapon";    // true

// Constructing and querying a DamageResult
const result = new DamageResult(
  [
    { type: slash, tags: [weapon], roll: dice(1, D8).plus(4).roll() },
    { type: slash, tags: [sneak], roll: dice(2, D6).roll() },
    { type: hellfire, tags: [weapon, hex], roll: dice(1, D6).roll() },
  ],
  [{ roll: dice(1, D4).roll() }],
);

result.totalOf("slashing"); // max(0, weapon + sneak)
result.byType;              // ReadonlyMap<DamageType, number>
result.reductionTotal;      // max(0, sum of reductions)
result.total;               // max(0, sum(byType) - reductionTotal)

// Composable tag / predicate filtering (drops untyped reductions)
const weaponOnly = result.filter("weapon");
weaponOnly.totalOf("slashing");
result.filter("weapon").filter((c) => c.tags.includes(hex));

// Enumerating standard values
STANDARD_DAMAGE_TYPES; // readonly ["acid", ..., "thunder"]
STANDARD_DAMAGE_TAGS;  // readonly ["weapon", ..., "sneak-attack"]
```
