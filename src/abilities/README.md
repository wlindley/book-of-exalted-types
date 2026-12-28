# `book-of-exalted-types/abilities`

Immutable, serializable D&D 5e (SRD 5.2.1) abilities, ability scores, modifiers, and proficiency bonuses.

## Imports

```ts
import {
  Ability,
  ALL_ABILITIES,
  AbilityScores,
  PartialAbilityScores,
  partialAbilityScores,
  ProficiencyBonus,
  type AbilityScoreLookup,
  type AbilityScoresInit,
  type PartialAbilityScoresInit,
} from "book-of-exalted-types/abilities";
```

## Public Interface

### `Ability` & `ALL_ABILITIES`
Closed string enum representing the six SRD 5.2.1 abilities (custom ability names are rejected at compile time).

- `Ability.STR` (`"strength"`), `Ability.DEX` (`"dexterity"`), `Ability.CON` (`"constitution"`), `Ability.INT` (`"intelligence"`), `Ability.WIS` (`"wisdom"`), `Ability.CHA` (`"charisma"`).
- `ALL_ABILITIES`: Frozen tuple `[Ability.STR, Ability.DEX, Ability.CON, Ability.INT, Ability.WIS, Ability.CHA]` in canonical order.

### `AbilityScoreLookup` & `AbilityScores`
Immutable, JSON-serializable collection of all six ability scores.

- `AbilityScoreLookup`: Narrow lookup interface `{ value(ability: Ability): number | undefined; modifier(ability: Ability): number | undefined }` implemented by both `AbilityScores` and `PartialAbilityScores`.
- `new AbilityScores(init: AbilityScoresInit)`: Validates that every ability score is a safe integer `>= 1` (uncapped above 30, throwing `RangeError` if invalid) and freezes the instance. `AbilityScoresInit` (`Readonly<Record<Ability, number>>`) accepts either enum computed keys (`{ [Ability.STR]: 10, ... }`) or full lowercase keys (`{ strength: 10, ... }`).
- **Properties**: `strength`, `dexterity`, `constitution`, `intelligence`, `wisdom`, `charisma`.
- `scores.value(ability: Ability): number`: Returns the score for `ability`.
- `scores.modifier(ability: Ability): number`: Returns `Math.floor((score - 10) / 2)`.
- `scores.with(ability: Ability, score: number): AbilityScores`: Returns a new `AbilityScores` with `ability` updated to `score` (safe integer `>= 1`), or returns the same frozen instance if `score` is unchanged. Throws `RangeError` for an invalid score.

### `PartialAbilityScores` & `partialAbilityScores()`
Immutable, JSON-serializable collection of zero or more ability scores (e.g., inanimate objects with no scores or Sentient Magic Items with only Intelligence, Wisdom, and Charisma).

- `partialAbilityScores()`: Returns an empty frozen `PartialAbilityScores` instance.
- `new PartialAbilityScores(init?: PartialAbilityScoresInit)`: Validates every present score is a safe integer `>= 1` (throwing `RangeError` if invalid), stores only present abilities, and freezes the instance (`PartialAbilityScoresInit`: `Readonly<Partial<Record<Ability, number>>>`).
- **Properties**: optional `strength`, `dexterity`, `constitution`, `intelligence`, `wisdom`, `charisma`.
- `scores.has(ability: Ability): boolean`: Returns `true` if `ability` has a score.
- `scores.value(ability: Ability): number | undefined`: Returns the score for `ability`, or `undefined` if absent.
- `scores.modifier(ability: Ability): number | undefined`: Returns `Math.floor((score - 10) / 2)`, or `undefined` if absent.
- `scores.with(ability: Ability, score: number): PartialAbilityScores`: Returns a new `PartialAbilityScores` with `ability` set to `score` (safe integer `>= 1`), or the same frozen instance if unchanged. Throws `RangeError` for an invalid score.
- `scores.without(ability: Ability): PartialAbilityScores`: Returns a new `PartialAbilityScores` without `ability`, or the same frozen instance if already absent.

### `ProficiencyBonus`
Immutable, JSON-serializable proficiency bonus value object.

- `new ProficiencyBonus(value: number)`: Validates `value` is a safe integer `>= 0` (throwing `RangeError` otherwise, normalizing `-0` to `0`) and freezes the instance.
- `ProficiencyBonus.fromLevel(level: number): ProficiencyBonus`: Derives the proficiency bonus for a character level (safe integer `>= 1`, uncapped: `1–4 → +2`, `5–8 → +3`, ..., `29–30 → +9`, `Math.floor((level - 1) / 4) + 2`). Throws `RangeError` for invalid level values.
- `ProficiencyBonus.fromCR(cr: number): ProficiencyBonus`: Derives the proficiency bonus for a monster Challenge Rating (`0`, `0.125`, `0.25`, `0.5` → `+2`, or safe integer `>= 1`, uncapped). Throws `RangeError` for invalid CR values.
- **Properties**:
  - `value`: Base proficiency bonus integer.
  - `half`: Half proficiency bonus rounded down (`Math.floor(value / 2)`).
  - `doubled`: Doubled proficiency bonus (`value * 2`, e.g., Expertise; throws `RangeError` if exceeding `Number.MAX_SAFE_INTEGER`).

## Examples

```ts
import {
  ALL_ABILITIES,
  Ability,
  AbilityScores,
  PartialAbilityScores,
  ProficiencyBonus,
  partialAbilityScores,
} from "book-of-exalted-types/abilities";

const scores = new AbilityScores({
  [Ability.STR]: 10, [Ability.DEX]: 18, [Ability.CON]: 14,
  [Ability.INT]: 12, [Ability.WIS]: 15, [Ability.CHA]: 16,
});

const fromPlainKeys = new AbilityScores({
  strength: 10, dexterity: 18, constitution: 14,
  intelligence: 12, wisdom: 15, charisma: 16,
});

scores.dexterity;             // 18
scores.value(Ability.WIS);    // 15
scores.modifier(Ability.WIS); // 2
scores.with(Ability.STR, 19); // new AbilityScores with strength = 19
ALL_ABILITIES.map((ability) => scores.modifier(ability));

const sentientItem = new PartialAbilityScores({
  [Ability.INT]: 16, [Ability.WIS]: 14, [Ability.CHA]: 18,
});
sentientItem.modifier(Ability.INT); // 3
sentientItem.modifier(Ability.STR); // undefined
const inanimateObject = partialAbilityScores();

const heroPb = ProficiencyBonus.fromLevel(5);   // value: 3, half: 1, doubled: 6
const goblinPb = ProficiencyBonus.fromCR(0.25); // value: 2, half: 1, doubled: 4
const customPb = new ProficiencyBonus(4);       // value: 4, half: 2, doubled: 8
```
