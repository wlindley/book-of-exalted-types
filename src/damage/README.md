# `book-of-exalted-types/damage`

Damage types and damage tags for 5th edition D&D (SRD 5.2.1).

## Imports

```ts
import {
  STANDARD_DAMAGE_TYPES,
  STANDARD_DAMAGE_TAGS,
  damageType,
  damageTag,
  type StandardDamageType,
  type CustomDamageType,
  type DamageType,
  type StandardDamageTag,
  type CustomDamageTag,
  type DamageTag,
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

## Examples

```ts
import {
  STANDARD_DAMAGE_TYPES,
  STANDARD_DAMAGE_TAGS,
  damageType,
  damageTag,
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

// Plain strings at runtime: usable as Map/Set keys and JSON values
const damageByType = new Map<DamageType, number>([
  [slash, 8],
  [hellfire, 5],
]);
const tags = new Set<DamageTag>([weapon, sneak, hex]);

// Enumerating standard values
STANDARD_DAMAGE_TYPES; // readonly ["acid", ..., "thunder"]
STANDARD_DAMAGE_TAGS;  // readonly ["weapon", ..., "sneak-attack"]
```
