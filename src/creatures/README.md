# `book-of-exalted-types/creatures`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) creature and object primitives and entities.

## Imports

```ts
import {
  ALL_SIZES,
  Creature,
  CreatureType,
  STANDARD_CREATURE_TYPES,
  Size,
  creature,
  creatureType,
  hitDieOf,
  isStandardCreatureType,
  sizeRank,
  spaceFeetOf,
  type CreatureInit,
  type CustomCreatureType,
  type Damageable,
  type StandardCreatureType,
} from "book-of-exalted-types/creatures";
```

(`Die` is imported from `book-of-exalted-types/dice`; `AbilityScores` and `ProficiencyBonus` are imported from `book-of-exalted-types/abilities`; `Skills` and `AbilityCheckSubject` are imported from `book-of-exalted-types/skills`; `DeathSaves`, `SavingThrows`, and `SavingThrowSubject` are imported from `book-of-exalted-types/saving-throws`; `DamageDefenses`, `DefenseSubject`, and `HitPoints` are imported from `book-of-exalted-types/defenses`; `Conditions` and `ConditionSubject` are imported from `book-of-exalted-types/conditions`.)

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

### `Creature` & `creature()`
- `new Creature(init: CreatureInit)` / `creature(init: CreatureInit)`: Constructs a frozen, JSON-serializable `Creature` implementing `Damageable`, `AbilityCheckSubject`, `SavingThrowSubject`, `DefenseSubject`, and `ConditionSubject`. Validates non-empty trimmed `id` and `name`, normalizes `type` (defaults to `CreatureType.HUMANOID`) and deduplicated `tags`, and defaults `size` (`Size.MEDIUM`), `skills`, `savingThrows`, `damageDefenses`, `deathSaves`, and `conditions`.
- **Derived Properties**: `armorClass` (delegating to `calculateArmorClass` from `book-of-exalted-types/equipment`).

## Examples

```ts
import { Ability, AbilityScores, ProficiencyBonus } from "book-of-exalted-types/abilities";
import { CreatureType, Size, creature } from "book-of-exalted-types/creatures";
import { hitPoints } from "book-of-exalted-types/defenses";
import { Skill, skills } from "book-of-exalted-types/skills";

const fighter = creature({
  id: "pc-1",
  name: "Valeros",
  size: Size.MEDIUM,
  type: CreatureType.HUMANOID,
  abilities: new AbilityScores({
    [Ability.STR]: 16, [Ability.DEX]: 14, [Ability.CON]: 14,
    [Ability.INT]: 10, [Ability.WIS]: 11, [Ability.CHA]: 10,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(3),
  hitPoints: hitPoints(28),
  skills: skills().withProficiency(Skill.ATHLETICS),
});

fighter.armorClass; // 12
```
