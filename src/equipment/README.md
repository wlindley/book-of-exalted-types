# `book-of-exalted-types/equipment`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) armor, shields, weapons, tools, Armor Class calculation, proficiencies, and D20 interceptors.

## Imports

```ts
import {
  ALL_ARMOR_CATEGORIES,
  ALL_WEAPON_CATEGORIES,
  ALL_WEAPON_RANGE_KINDS,
  Armor,
  ArmorCategory,
  ArmorClassResult,
  EquipmentProficiencies,
  STANDARD_TOOLS,
  STANDARD_WEAPON_MASTERIES,
  STANDARD_WEAPON_PROPERTIES,
  Shield,
  Tool,
  Weapon,
  WeaponCategory,
  WeaponMastery,
  WeaponProperty,
  WeaponRangeKind,
  applyToolProficiency,
  calculateArmorClass,
  equipmentD20Interceptor,
  equipmentProficiencies,
  isStandardTool,
  isStandardWeaponMastery,
  isStandardWeaponProperty,
  tool,
  toolAbilityOf,
  weaponMastery,
  weaponProperty,
  type ArmorInit,
  type ShieldInit,
  type ArmorClassBonus,
  type ArmorClassFormula,
  type ArmorClassOptions,
  type CustomTool,
  type CustomWeaponMastery,
  type CustomWeaponProperty,
  type EquipmentAttackContext,
  type EquipmentD20Snapshot,
  type EquipmentInterceptorOptions,
  type EquipmentProficienciesInit,
  type StandardTool,
  type StandardWeaponMastery,
  type StandardWeaponProperty,
  type TwoHandedMode,
  type WeaponInit,
  type WeaponRange,
  type WeaponTarget,
} from "book-of-exalted-types/equipment";
```

(`Ability` and `AbilityScores` are imported from `book-of-exalted-types/abilities`; `DamagePool` is imported from `book-of-exalted-types/damage`; `D20TestInterceptor` is imported from `book-of-exalted-types/d20-test`; `AbilityCheck` and `AbilityCheckContext` are imported from `book-of-exalted-types/skills`; `SavingThrowContext` is imported from `book-of-exalted-types/saving-throws`.)

## Public Interface

### `ArmorCategory`, `ALL_ARMOR_CATEGORIES`, & `Armor`
- `ArmorCategory`: Closed enum with `LIGHT` (`"light"`), `MEDIUM` (`"medium"`), and `HEAVY` (`"heavy"`).
- `ALL_ARMOR_CATEGORIES`: Frozen tuple of all three `ArmorCategory` values.
- `new Armor(init: ArmorInit)`: Constructs a frozen `Armor` value object (`id`, `baseId`, `name`, `category`, `baseAc`, optional `maxDexBonus` defaulting to `2` for Medium armor and disallowed on Light/Heavy, optional `strengthRequirement`, `stealthDisadvantage`, `weightLb`, optional `costCp`).
- `armor.speedPenaltyFor(abilities: AbilityScores): number`: Returns `10` if `strengthRequirement` is set and `abilities.value(Ability.STR) < strengthRequirement`, otherwise `0`.
- Built-in SRD 5.2.1 presets: `Armor.PADDED`, `Armor.LEATHER`, `Armor.STUDDED_LEATHER`, `Armor.HIDE`, `Armor.CHAIN_SHIRT`, `Armor.SCALE_MAIL`, `Armor.BREASTPLATE`, `Armor.HALF_PLATE`, `Armor.RING_MAIL`, `Armor.CHAIN_MAIL`, `Armor.SPLINT`, `Armor.PLATE` (and `Armor.SRD_ALL`).

### `Shield`
- `new Shield(init: ShieldInit)`: Constructs a frozen `Shield` value object (`id`, `name`, `acBonus`, `weightLb`, optional `costCp`).
- Built-in SRD 5.2.1 preset: `Shield.STANDARD` (`+2` AC, 6 lb., 10 GP; and `Shield.SRD_ALL`).

### `calculateArmorClass(options: ArmorClassOptions): ArmorClassResult`
Computes Armor Class from `abilities`, optional `armor`, optional `shield`, optional `proficiencies` / `hasShieldTraining` (`hasShieldTraining` takes precedence over `proficiencies.shields`, defaulting to `true`), optional declarative `formulas: readonly ArmorClassFormula[]` (`{ label?, base, abilities, maxDexBonus?, requiresUnarmored?, allowsShield? }`, deduplicating repeated abilities and choosing the legal combination maximizing total AC), and optional `bonuses: readonly ArmorClassBonus[]` (`{ value, source? }`). Returns a frozen `ArmorClassResult` instance exposing `base`, `shieldBonus`, `flatBonus`, `source`, and derived `total` (throwing `RangeError` on safe-integer overflow).

### `WeaponMastery`, `STANDARD_WEAPON_MASTERIES`, & `weaponMastery()`
- Branded string union (`StandardWeaponMastery | CustomWeaponMastery`) with frozen SRD 5.2.1 constants: `CLEAVE`, `GRAZE`, `NICK`, `PUSH`, `SAP`, `SLOW`, `TOPPLE`, `VEX`.
- `weaponMastery(name: string): WeaponMastery`: Normalizes whitespace and casing; rejects empty strings.
- `isStandardWeaponMastery(value: WeaponMastery): value is StandardWeaponMastery`: Type guard for the 8 SRD masteries.

### `Weapon`, `WeaponCategory`, `WeaponRangeKind`, & `WeaponProperty`
- Closed enums `WeaponCategory` (`SIMPLE`, `MARTIAL`) and `WeaponRangeKind` (`MELEE`, `RANGED`), paired with frozen `ALL_WEAPON_CATEGORIES` and `ALL_WEAPON_RANGE_KINDS` tuples.
- Branded string union `WeaponProperty` (`StandardWeaponProperty | CustomWeaponProperty`) with all 10 SRD 5.2.1 constants, `STANDARD_WEAPON_PROPERTIES`, `weaponProperty(name)`, and `isStandardWeaponProperty(value)`.
- `new Weapon(init: WeaponInit)`: Constructs a frozen `Weapon` value object (`id`, `baseId`, `name`, `category`, `rangeKind`, `damage: DamagePool`, optional `versatileDamage: DamagePool`, `properties`, optional `range: WeaponRange` (`{ normal, long }`), optional `ammunitionType`, optional `twoHanded: TwoHandedMode` (`"always" | "unmounted"`), optional `mastery`, `weightLb`, optional `costCp`).
- `weapon.hasProperty(property: WeaponProperty): boolean`, `weapon.hasHeavyDisadvantageFor(abilities: AbilityScores): boolean`, & `weapon.withId(id: string): Weapon` (returns a frozen copy with normalized `id` while preserving `baseId` and all other fields, or `this` on no-op—enabling multiple distinct instances of identical weapon presets in a loadout).
- All 38 SRD 5.2.1 weapon presets as static properties on `Weapon` (and `Weapon.SRD_ALL`).

### `Tool`, `STANDARD_TOOLS`, `tool()`, & `toolAbilityOf()`
- Branded string union (`StandardTool | CustomTool`) covering all 37 SRD 5.2.1 tools (17 Artisan's Tools, 6 standalone Other Tools, 4 Gaming Set variants, and 10 Musical Instrument variants).
- `tool(name: string): Tool`: Normalizes whitespace and casing; rejects empty strings.
- `isStandardTool(value: Tool): value is StandardTool`: Type guard for SRD 5.2.1 standard tools.
- `toolAbilityOf(value: Tool): Ability | undefined`: Returns the SRD 5.2.1 default `Ability` for standard tools (narrowed to `Ability` when passed a `StandardTool`), or `undefined` for custom tools.

### `EquipmentProficiencies`, `equipmentProficiencies()`, & `applyToolProficiency()`
- `WeaponTarget`: `Weapon | string` (matched by normalized `baseId`).
- `equipmentProficiencies()` / `new EquipmentProficiencies(init: EquipmentProficienciesInit)`: Immutable, JSON-serializable builder tracking `armorCategories`, `shields`, `weaponCategories`, `weapons` (normalized `baseId`s), `weaponMasteries` (normalized `baseId`s), and `tools`.
- Builder methods (accepting `T | readonly T[]`, returning the same frozen instance on no-op): `withArmorTraining`, `withShieldTraining()`, `withoutShieldTraining()`, `withWeaponCategory`, `withWeapon`, `withWeaponMastery`, `withTool`.
- Query methods: `hasArmorTraining(target: Armor | ArmorCategory)`, `hasWeaponProficiency(target: WeaponTarget)` (checks `weaponCategories` + `weapons` for `Weapon`, or `weapons` for a `string` ID), `hasWeaponMastery(target: WeaponTarget)`, `hasToolProficiency(target: Tool)`.
- `applyToolProficiency(check, targetTool, proficiencies)`: Calls `check.withToolProficiency(tool(targetTool))` (passing the normalized tool name as provenance `source`) when proficient to trigger SRD 5.2.1 Tool + Skill Synergy, or returns `check` unchanged.

### `equipmentD20Interceptor(options?)` & `equipmentD20Interceptor(extract, options?)`
Returns a stateless `D20TestInterceptor<TContext>` accepting either a context extending `EquipmentD20Snapshot` directly or an `extract(context) => EquipmentD20Snapshot | undefined` callback plus optional `EquipmentInterceptorOptions` (`{ priority? }`).
- `EquipmentAttackContext`: `{ kind: "attack-roll"; ability?: Ability }`.
- `EquipmentD20Snapshot`: `{ test: AbilityCheckContext | SavingThrowContext | EquipmentAttackContext; abilities?: AbilityScores; armor?: Armor; proficiencies?: EquipmentProficiencies; weapon?: Weapon }`.
- Applies Disadvantage during `beforeRoll` for:
  - Armor `stealthDisadvantage` on `DEX (Stealth)` ability checks.
  - Lack of armor training on any STR or DEX ability check, saving throw, or attack roll (skipped when `proficiencies` is omitted).
  - `Heavy` weapon Disadvantage on Melee attacks with `STR < 13` or Ranged attacks with `DEX < 13`.

## Examples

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
