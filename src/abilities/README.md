# `book-of-exalted-types/abilities`

Immutable, serializable D&D 5e (SRD 5.2.1) abilities, ability scores, and modifiers.

## Imports

```ts
import {
  Ability,
  ALL_ABILITIES,
  AbilityScores,
  type AbilityScoresInit,
} from "book-of-exalted-types/abilities";
```

## Public Interface

### `Ability` & `ALL_ABILITIES`
Closed string enum representing the six SRD 5.2.1 abilities (custom ability names are rejected at compile time and runtime).

- `Ability.STR` (`"strength"`), `Ability.DEX` (`"dexterity"`), `Ability.CON` (`"constitution"`), `Ability.INT` (`"intelligence"`), `Ability.WIS` (`"wisdom"`), `Ability.CHA` (`"charisma"`).
- `ALL_ABILITIES`: Frozen tuple `[Ability.STR, Ability.DEX, Ability.CON, Ability.INT, Ability.WIS, Ability.CHA]` in canonical order.

### `AbilityScores`
Immutable, JSON-serializable collection of all six ability scores.

- `new AbilityScores(init: AbilityScoresInit)`: Validates that every ability score is a safe integer `>= 1` (uncapped above 30, throwing `RangeError` if invalid or missing) and freezes the instance. `AbilityScoresInit` (`Readonly<Record<Ability, number>>`) accepts either enum computed keys (`{ [Ability.STR]: 10, ... }`) or full lowercase keys (`{ strength: 10, ... }`).
- **Properties**: `strength`, `dexterity`, `constitution`, `intelligence`, `wisdom`, `charisma`.
- `scores.scoreOf(ability: Ability): number`: Returns the score for `ability`. Throws `RangeError` for an unknown runtime ability.
- `scores.modifierOf(ability: Ability): number`: Returns `Math.floor((score - 10) / 2)`. Throws `RangeError` for an unknown runtime ability.
- `scores.with(ability: Ability, score: number): AbilityScores`: Returns a new `AbilityScores` with `ability` updated to `score` (safe integer `>= 1`), or returns the same frozen instance if `score` is unchanged. Throws `RangeError` for an unknown runtime ability or invalid score.

## Examples

```ts
import { ALL_ABILITIES, Ability, AbilityScores } from "book-of-exalted-types/abilities";

const scores = new AbilityScores({
  [Ability.STR]: 10, [Ability.DEX]: 18, [Ability.CON]: 14,
  [Ability.INT]: 12, [Ability.WIS]: 15, [Ability.CHA]: 16,
});

const fromPlainKeys = new AbilityScores({
  strength: 10, dexterity: 18, constitution: 14,
  intelligence: 12, wisdom: 15, charisma: 16,
});

scores.dexterity;                // 18
scores.scoreOf(Ability.WIS);     // 15
scores.modifierOf(Ability.WIS);  // 2
scores.with(Ability.STR, 19);    // new AbilityScores with strength = 19
ALL_ABILITIES.map((ability) => scores.modifierOf(ability));
```
