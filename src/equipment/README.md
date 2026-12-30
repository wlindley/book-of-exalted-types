# `book-of-exalted-types/equipment`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) equipment, armor, shields, and Armor Class calculation.

## Imports

```ts
import {
  ALL_ARMOR_CATEGORIES,
  Armor,
  ArmorCategory,
  Shield,
  calculateArmorClass,
  type ArmorInit,
  type ShieldInit,
  type ArmorClassBonus,
  type ArmorClassFormula,
  type ArmorClassOptions,
  type ArmorClassResult,
} from "book-of-exalted-types/equipment";
```

(`AbilityScores` is imported from `book-of-exalted-types/abilities`.)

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
