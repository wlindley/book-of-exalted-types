# `book-of-exalted-types/equipment`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) equipment, armor, shields, and Armor Class calculation.

## Imports

```ts
import {
  ALL_ARMOR_CATEGORIES,
  ALL_WEAPON_CATEGORIES,
  ALL_WEAPON_PROPERTIES,
  ALL_WEAPON_RANGE_KINDS,
  Armor,
  ArmorCategory,
  STANDARD_WEAPON_MASTERIES,
  Shield,
  Weapon,
  WeaponCategory,
  WeaponMastery,
  WeaponProperty,
  WeaponRangeKind,
  calculateArmorClass,
  isStandardWeaponMastery,
  weaponMastery,
  type ArmorInit,
  type ShieldInit,
  type ArmorClassBonus,
  type ArmorClassFormula,
  type ArmorClassOptions,
  type ArmorClassResult,
  type CustomWeaponMastery,
  type StandardWeaponMastery,
  type TwoHandedMode,
  type WeaponInit,
  type WeaponRange,
} from "book-of-exalted-types/equipment";
```

(`AbilityScores` is imported from `book-of-exalted-types/abilities`; `DamagePool` is imported from `book-of-exalted-types/damage`.)

## Public Interface

### `ArmorCategory`, `ALL_ARMOR_CATEGORIES`, & `Armor`
- `ArmorCategory`: Closed enum with `LIGHT` (`"light"`), `MEDIUM` (`"medium"`), and `HEAVY` (`"heavy"`).
- `ALL_ARMOR_CATEGORIES`: Frozen tuple of all three `ArmorCategory` values.
- `new Armor(init: ArmorInit)`: Constructs a frozen `Armor` value object (`id`, `baseId`, `name`, `category`, `baseAc`, optional `maxDexBonus` defaulting to `2` for Medium armor, optional `strengthRequirement`, `stealthDisadvantage`, `weightLb`, optional `costCp`).
- `armor.speedPenaltyFor(abilities: AbilityScores): number`: Returns `10` if `strengthRequirement` is set and `abilities.value(Ability.STR) < strengthRequirement`, otherwise `0`.
- Built-in SRD 5.2.1 presets: `Armor.PADDED`, `Armor.LEATHER`, `Armor.STUDDED_LEATHER`, `Armor.HIDE`, `Armor.CHAIN_SHIRT`, `Armor.SCALE_MAIL`, `Armor.BREASTPLATE`, `Armor.HALF_PLATE`, `Armor.RING_MAIL`, `Armor.CHAIN_MAIL`, `Armor.SPLINT`, `Armor.PLATE`.

### `Shield`
- `new Shield(init: ShieldInit)`: Constructs a frozen `Shield` value object (`id`, `name`, `acBonus`, `weightLb`, optional `costCp`).
- Built-in SRD 5.2.1 preset: `Shield.STANDARD` (`+2` AC, 6 lb., 10 GP).

### `calculateArmorClass(options: ArmorClassOptions): ArmorClassResult`
Computes Armor Class from `abilities`, optional `armor`, optional `shield`, optional `hasShieldTraining` (defaults to `true`), optional declarative `formulas: readonly ArmorClassFormula[]` (`{ label?, base, abilities, maxDex?, requiresUnarmored?, allowsShield? }`, choosing the legal combination maximizing total AC), and optional `bonuses: readonly ArmorClassBonus[]` (`{ value, source? }`). Returns a frozen `{ base, shieldBonus, flatBonus, total, source }` result.

### `WeaponMastery`, `STANDARD_WEAPON_MASTERIES`, & `weaponMastery()`
- Branded string union (`StandardWeaponMastery | CustomWeaponMastery`) with frozen SRD 5.2.1 constants: `CLEAVE`, `GRAZE`, `NICK`, `PUSH`, `SAP`, `SLOW`, `TOPPLE`, `VEX`.
- `weaponMastery(name: string): WeaponMastery`: Normalizes whitespace and casing; rejects empty strings.
- `isStandardWeaponMastery(value: WeaponMastery): value is StandardWeaponMastery`: Type guard for the 8 SRD masteries.

### `Weapon`, `WeaponCategory`, `WeaponRangeKind`, & `WeaponProperty`
- Closed enums `WeaponCategory` (`SIMPLE`, `MARTIAL`), `WeaponRangeKind` (`MELEE`, `RANGED`), and `WeaponProperty` (all 10 SRD properties), paired with frozen `ALL_WEAPON_CATEGORIES`, `ALL_WEAPON_RANGE_KINDS`, and `ALL_WEAPON_PROPERTIES` tuples.
- `new Weapon(init: WeaponInit)`: Constructs a frozen `Weapon` value object (`id`, `baseId`, `name`, `category`, `rangeKind`, `damage: DamagePool`, optional `versatileDamage: DamagePool`, `properties`, optional `range: WeaponRange` (`{ normal, long }`), optional `ammunitionType`, optional `twoHanded: TwoHandedMode` (`"always" | "unmounted"`), optional `mastery`, `weightLb`, optional `costCp`).
- `weapon.hasProperty(property: WeaponProperty): boolean` & `weapon.hasHeavyDisadvantageFor(abilities: AbilityScores): boolean`.
- All 38 SRD 5.2.1 weapon presets as static properties on `Weapon` (and `Weapon.SRD_ALL`).

## Usage Example

```ts
import { Ability, AbilityScores } from "book-of-exalted-types/abilities";
import { Armor, Shield, calculateArmorClass } from "book-of-exalted-types/equipment";

const abilities = new AbilityScores({
  [Ability.STR]: 16,
  [Ability.DEX]: 12,
  [Ability.CON]: 14,
  [Ability.INT]: 10,
  [Ability.WIS]: 11,
  [Ability.CHA]: 10,
});

const ac = calculateArmorClass({
  abilities,
  armor: Armor.CHAIN_MAIL,
  shield: Shield.STANDARD,
});
```
