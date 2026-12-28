# `book-of-exalted-types/saving-throws`

Immutable, serializable D&D 5e (SRD 5.2.1) saving throw proficiencies, prompts, and `D20Test` builders.

## Imports

```ts
import {
  SavingThrows,
  savingThrows,
  AbilitySavingThrow,
  SavingThrowProfile,
  savingThrow,
  type SavingThrowsInit,
  type SavingThrow,
  type AbilitySavingThrowContext,
  type SavingThrowContext,
  type SavingThrowSubject,
} from "book-of-exalted-types/saving-throws";
```

## Public Interface

### `SavingThrows` & `savingThrows()`
Immutable, JSON-serializable saving throw proficiency configuration for player characters and monsters.

- `savingThrows()`: Returns an empty frozen `SavingThrows` instance.
- `new SavingThrows(init?: SavingThrowsInit)`: Constructs a deeply frozen `SavingThrows` instance (`SavingThrowsInit`: `{ readonly proficiencies?: readonly Ability[] }`). Throws `RangeError` for duplicate proficiencies.
- `saves.proficiencies: readonly Ability[]`: Frozen list of proficient abilities.
- `saves.proficient(ability: Ability): boolean`: Returns `true` if `ability` is in `proficiencies`.
- `saves.withProficiency(target: Ability | readonly Ability[], proficient?: boolean): SavingThrows`: Grants (`proficient` defaults to `true`) or revokes (`false`) proficiency for one ability or an array of abilities (empty array or unchanged state returns the same frozen instance). Throws `RangeError` for duplicate abilities in an array.

### `AbilitySavingThrow` & `SavingThrowProfile`
Reusable, serializable saving throw prompts evaluated against a `SavingThrowSubject` into `D20Test<SavingThrowContext>` specifications (using `Ability`, `AbilityScoreLookup`, and `ProficiencyBonus` from `book-of-exalted-types/abilities`, and `D20Test` from `book-of-exalted-types/d20-test`).

- `new AbilitySavingThrow(ability: Ability)` / `savingThrow(ability: Ability)`: Frozen ability saving throw prompt (`kind: "ability"`, `ability`).
- `SavingThrow`: `AbilitySavingThrow`.
- `AbilitySavingThrowContext` / `SavingThrowContext`: Frozen, serializable `D20Test` context `{ readonly kind: "saving-throw"; readonly saveKind: "ability"; readonly ability: Ability; readonly proficient: boolean }`.
- `SavingThrowSubject`: `{ readonly abilities?: AbilityScoreLookup; readonly proficiencyBonus?: ProficiencyBonus; readonly savingThrows?: SavingThrows }`.
- `new SavingThrowProfile(subject: SavingThrowSubject)`: Immutable holder implementing `SavingThrowSubject` (defaults `proficiencyBonus` to `0` and `savingThrows` to `savingThrows()`).
- `profile.d20Test(save: SavingThrow): D20Test<SavingThrowContext>`: Builds a `D20Test` with ability modifier, proficiency bonus when proficient, and frozen structured context. When the subject lacks the save's ability score, returns a bare `D20Test` with `forcedOutcome` set to fail (`"No <ability> score"`).

## Examples

```ts
import {
  Ability,
  AbilityScores,
  PartialAbilityScores,
  ProficiencyBonus,
} from "book-of-exalted-types/abilities";
import { D20TestResolver } from "book-of-exalted-types/d20-test";
import {
  SavingThrowProfile,
  savingThrow,
  savingThrows,
} from "book-of-exalted-types/saving-throws";

const resolver = new D20TestResolver();

const paladin = new SavingThrowProfile({
  abilities: new AbilityScores({
    [Ability.STR]: 16, [Ability.DEX]: 10, [Ability.CON]: 14,
    [Ability.INT]: 10, [Ability.WIS]: 12, [Ability.CHA]: 18,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(6),
  savingThrows: savingThrows().withProficiency([Ability.WIS, Ability.CHA]),
});

const wisSave = paladin.d20Test(savingThrow(Ability.WIS));
const outcome = await resolver.resolveAgainst(wisSave, 15);

const sentientSword = new SavingThrowProfile({
  abilities: new PartialAbilityScores({
    [Ability.INT]: 16, [Ability.WIS]: 14, [Ability.CHA]: 18,
  }),
});
const autoFailStr = await resolver.resolveAgainst(
  sentientSword.d20Test(savingThrow(Ability.STR)),
  15,
);
```
