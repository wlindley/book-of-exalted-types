# `book-of-exalted-types/creatures`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) creature and object primitives and entities.

## Imports

```ts
import {
  ALL_SIZES,
  CreatureType,
  STANDARD_CREATURE_TYPES,
  Size,
  creatureType,
  hitDieOf,
  isStandardCreatureType,
  sizeRank,
  spaceFeetOf,
  type CustomCreatureType,
  type Damageable,
  type StandardCreatureType,
} from "book-of-exalted-types/creatures";
```

(`Die` is imported from `book-of-exalted-types/dice`; `DamageDefenses`, `DefenseSubject`, and `HitPoints` are imported from `book-of-exalted-types/defenses`.)

## Public Interface

### `Size`, `ALL_SIZES`, `spaceFeetOf()`, `hitDieOf()`, & `sizeRank()`
- `Size`: Closed enum with `TINY` (`"tiny"`), `SMALL` (`"small"`), `MEDIUM` (`"medium"`), `LARGE` (`"large"`), `HUGE` (`"huge"`), and `GARGANTUAN` (`"gargantuan"`).
- `ALL_SIZES`: Frozen tuple of all six `Size` values in ascending order.
- `spaceFeetOf(size: Size): number`: Returns the SRD 5.2.1 occupied space width in feet (`2.5`, `5`, `5`, `10`, `15`, `20`).
- `hitDieOf(size: Size): Die`: Returns the SRD 5.2.1 monster Hit Die by size (`D4` through `D20`).
- `sizeRank(size: Size): number`: Returns the ascending ordinal index (`0..5`) for size comparisons.

### `CreatureType`, `STANDARD_CREATURE_TYPES`, `creatureType()`, & `isStandardCreatureType()`
- Branded string union (`StandardCreatureType | CustomCreatureType`) with frozen SRD 5.2.1 constants (`ABERRATION`, `BEAST`, `CELESTIAL`, `CONSTRUCT`, `DRAGON`, `ELEMENTAL`, `FEY`, `FIEND`, `GIANT`, `HUMANOID`, `MONSTROSITY`, `OOZE`, `PLANT`, `UNDEAD`).
- `STANDARD_CREATURE_TYPES`: Frozen tuple of all 14 `StandardCreatureType` literals.
- `creatureType(name: string): CreatureType`: Trims, lowercases, and collapses internal whitespace; throws `RangeError` if empty.
- `isStandardCreatureType(value: CreatureType): value is StandardCreatureType`: Type guard for the 14 SRD creature types.

### `Damageable`
- Narrow structural capability interface extending `DefenseSubject` (`book-of-exalted-types/defenses`): `{ readonly size: Size; readonly armorClass: number; readonly hitPoints: HitPoints; readonly damageDefenses: DamageDefenses }`.

## Examples

```ts
import {
  CreatureType,
  Size,
  creatureType,
  hitDieOf,
  sizeRank,
  spaceFeetOf,
} from "book-of-exalted-types/creatures";

spaceFeetOf(Size.LARGE); // 10
hitDieOf(Size.MEDIUM); // D8
sizeRank(Size.HUGE) - sizeRank(Size.MEDIUM); // 2
const custom = creatureType("Clockwork");
CreatureType.HUMANOID; // "humanoid"
```
