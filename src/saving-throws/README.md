# `book-of-exalted-types/saving-throws`

Immutable, serializable D&D 5e (SRD 5.2.1) saving throw proficiencies, prompts, and `D20Test` builders.

## Imports

```ts
import {
  ALL_SAVES,
  CONCENTRATION_SAVE,
  DEATH_SAVE,
  DEATH_SAVE_DC,
  SavingThrows,
  savingThrows,
  AbilitySavingThrow,
  ConcentrationSavingThrow,
  DeathSavingThrow,
  DeathSaveEvaluator,
  DeathSaveEffect,
  DeathSaveStatus,
  DeathSaveTransition,
  DeathSaves,
  SavingThrowProfile,
  savingThrow,
  concentrationSavingThrow,
  deathSavingThrow,
  deathSaves,
  concentrationSaveDc,
  type SaveProficiencyTarget,
  type SaveProficiencyScope,
  type SaveTarget,
  type SaveScope,
  type DeathSaveCriticalFace,
  type SaveAbilityBonus,
  type SaveAbilityBonusOptions,
  type SaveAdvantageEntry,
  type SaveFlatBonus,
  type SaveFloorEntry,
  type SavingThrowsInit,
  type StatBlockSavingThrowSpec,
  type StatBlockSavingThrowValue,
  type StatBlockSavingThrowsInit,
  type StatBlockSavingThrowsMap,
  type VoluntaryFailure,
  type SavingThrow,
  type AbilitySavingThrowContext,
  type DeathSavingThrowContext,
  type SavingThrowContext,
  type SavingThrowSubject,
  type DeathSaveDamageOptions,
  type DeathSavesInit,
} from "book-of-exalted-types/saving-throws";
```

## Public Interface

### `ALL_SAVES`, `CONCENTRATION_SAVE`, `DEATH_SAVE`, `SaveTarget`, & `SaveScope`
Scope constants and types for configuring saving throws (reusing `Ability` from `book-of-exalted-types/abilities`).

- `ALL_SAVES`: Scope constant `"all"` applying to all saving throws (all six abilities, Concentration saves, and Death Saving Throws).
- `CONCENTRATION_SAVE`: Scope constant `"concentration"` targeting Constitution saving throws made to maintain Concentration (without leaking into general Constitution saves).
- `DEATH_SAVE`: Scope constant `"death"` targeting Death Saving Throws.
- `SaveProficiencyTarget`: `Ability | typeof DEATH_SAVE`.
- `SaveProficiencyScope`: `SaveProficiencyTarget | typeof ALL_SAVES` (`CONCENTRATION_SAVE` cannot be granted standalone proficiency without Constitution save proficiency).
- `SaveTarget`: `Ability | typeof CONCENTRATION_SAVE | typeof DEATH_SAVE`.
- `SaveScope`: `SaveTarget | typeof ALL_SAVES`.

### `SavingThrows` & `savingThrows()`
Immutable, JSON-serializable saving throw configuration for player characters and monsters.

- `savingThrows()`: Returns an empty frozen `SavingThrows` instance.
- `new SavingThrows(init?: SavingThrowsInit)`: Constructs a deeply frozen `SavingThrows` instance (`SavingThrowsInit`: `{ readonly proficiencies?: readonly SaveProficiencyTarget[]; readonly allSavesProficient?: boolean; readonly abilityBonuses?: readonly SaveAbilityBonus[]; readonly flatBonuses?: readonly SaveFlatBonus[]; readonly advantageSources?: readonly SaveAdvantageEntry[]; readonly disadvantageSources?: readonly SaveAdvantageEntry[]; readonly floors?: readonly SaveFloorEntry[]; readonly deathSaveCriticalFaces?: readonly DeathSaveCriticalFace[] }`). Throws `RangeError` for duplicate proficiencies or invalid `min`/`value`/`minValue`/`minFace`; omits `0`-value flat bonuses.
- `SavingThrows.fromStatBlock(init: StatBlockSavingThrowsInit): SavingThrows`: Decomposes a monster/NPC stat block's saving throw bonuses (`StatBlockSavingThrowsInit`: `{ readonly abilities: AbilityScores; readonly proficiencyBonus: ProficiencyBonus; readonly savingThrows: StatBlockSavingThrowsMap; readonly source?: string }`, where `StatBlockSavingThrowsMap` maps `Ability` keys to `StatBlockSavingThrowValue` = `number | StatBlockSavingThrowSpec`, and `StatBlockSavingThrowSpec` is `{ readonly bonus: number; readonly source?: string }`) into boolean proficiency (`pb > 0 && bonus - mod >= pb`) plus any non-zero residual flat bonus (labeled with per-entry `source`, falling back to `init.source`, then `"Stat Block"`). Returns `savingThrows()` for an empty map; throws `RangeError` for non-safe-integer bonuses or safe-integer overflow.
- `saves.proficiencies: readonly SaveProficiencyTarget[]`: Frozen list of explicitly proficient saves.
- `saves.allSavesProficient: boolean`: Whether proficiency applies to all saving throws (e.g., Monk Disciplined Survivor).
- `saves.abilityBonuses: readonly SaveAbilityBonus[]`: Frozen list of `{ scope, ability, min?, source? }` additional ability modifiers dynamically read from `abilities` (e.g., Paladin Aura of Protection, Bladesong).
- `saves.flatBonuses: readonly SaveFlatBonus[]`: Frozen list of non-zero `{ scope, value, source? }` flat saving throw bonuses and penalties.
- `saves.advantageSources: readonly SaveAdvantageEntry[]`: Frozen list of `{ scope, source? }` unconditional saving throw advantage sources.
- `saves.disadvantageSources: readonly SaveAdvantageEntry[]`: Frozen list of `{ scope, source? }` unconditional saving throw disadvantage sources.
- `saves.floors: readonly SaveFloorEntry[]`: Frozen list of `{ scope, minValue, source? }` minimum d20 roll floors (`1..20`).
- `saves.deathSaveCriticalFaces: readonly DeathSaveCriticalFace[]`: Frozen list of `{ minFace, source? }` death save critical success thresholds (`2..20`, e.g., Champion Defy Death `18`).
- `saves.deathSaveCriticalFace: DeathSaveCriticalFace | undefined`: Derived getter returning the first entry with the lowest `minFace`, or `undefined` if none are set.
- `saves.proficient(target: SaveTarget): boolean`: Returns `true` if `allSavesProficient` is enabled or the effective proficiency target (`Ability.CON` for `CONCENTRATION_SAVE`) is in `proficiencies`.
- `saves.withProficiency(target: SaveProficiencyScope | readonly SaveProficiencyScope[]): SavingThrows` / `saves.withoutProficiency(target: SaveProficiencyScope | readonly SaveProficiencyScope[]): SavingThrows`: Grants or revokes proficiency for one scope or an array of scopes (preserving individual `proficiencies` when `ALL_SAVES` is cleared; duplicate scopes are silently deduplicated; empty array or unchanged state returns the same frozen instance).
- `saves.withAbilityBonus(scope: SaveScope, ability: Ability, options?: SaveAbilityBonusOptions): SavingThrows`: Appends an additional ability modifier for `scope` (`SaveAbilityBonusOptions`: `{ readonly min?: number; readonly source?: string }`; omitted `source` defaults to `ability` on the produced `D20Test` modifier). Throws `RangeError` for non-safe-integer `min`.
- `saves.plus(scope: SaveScope, value: number, source?: string): SavingThrows`: Appends a flat bonus for `scope` (returns the same frozen instance when `value` is `0`). Throws `RangeError` for non-safe-integer `value`.
- `saves.minus(scope: SaveScope, value: number, source?: string): SavingThrows`: Appends a negated flat modifier (`-value`) for `scope` (returns the same frozen instance when `value` is `0`). Throws `RangeError` for non-safe-integer `value`.
- `saves.withAdvantage(scope: SaveScope | readonly SaveScope[], source?: string): SavingThrows`: Appends unconditional advantage for one scope or an array of scopes (duplicate scopes are silently deduplicated; empty array returns the same frozen instance).
- `saves.withDisadvantage(scope: SaveScope | readonly SaveScope[], source?: string): SavingThrows`: Appends unconditional disadvantage for one scope or an array of scopes (duplicate scopes are silently deduplicated; empty array returns the same frozen instance).
- `saves.withFloor(scope: SaveScope, minValue: number, source?: string): SavingThrows`: Appends a minimum d20 floor (`1..20`) for `scope`. Throws `RangeError` for non-safe-integer or out-of-range `minValue`.
- `saves.withDeathSaveCriticalFace(minFace: number, source?: string): SavingThrows`: Appends a death save critical success face threshold (`2..20`, e.g., `18` for Champion Defy Death). Throws `RangeError` for non-safe-integer or out-of-range `minFace`.

### `AbilitySavingThrow`, `ConcentrationSavingThrow`, `DeathSavingThrow`, `DeathSaveEvaluator`, & `SavingThrowProfile`
Reusable, serializable saving throw prompts evaluated against a `SavingThrowSubject` into `D20Test<SavingThrowContext>` specifications (using `Ability`, `AbilityScoreLookup`, and `ProficiencyBonus` from `book-of-exalted-types/abilities`, and `D20Test` / `TargetOutcomeEvaluator` from `book-of-exalted-types/d20-test`).

- `DEATH_SAVE_DC`: `10` (standard SRD 5.2.1 Death Saving Throw DC).
- `new DeathSaveEvaluator(criticalSuccessFace?: number)`: Frozen `TargetOutcomeEvaluator` (`kind: "death-save"`, `criticalSuccessFace` defaulting to `20`, range `2..20`) that fails on `rawD20 === 1`, succeeds on `rawD20 >= criticalSuccessFace`, and meets-or-beats `target` otherwise.
- `VoluntaryFailure`: `{ readonly source?: string }` representing choosing to fail a save without rolling.
- `new AbilitySavingThrow(ability: Ability, voluntaryFailure?: VoluntaryFailure)` / `savingThrow(ability: Ability)`: Frozen ability saving throw prompt (`kind: "ability"`, `ability`, optional `voluntaryFailure`) with `.withVoluntaryFailure(source?: string): AbilitySavingThrow` (returns the same frozen instance if unchanged).
- `new ConcentrationSavingThrow(voluntaryFailure?: VoluntaryFailure)` / `concentrationSavingThrow()`: Frozen Concentration saving throw prompt (`kind: "concentration"`, `ability: Ability.CON`, optional `voluntaryFailure`) with `.withVoluntaryFailure(source?: string): ConcentrationSavingThrow` (returns the same frozen instance if unchanged).
- `new DeathSavingThrow(voluntaryFailure?: VoluntaryFailure)` / `deathSavingThrow()`: Frozen Death Saving Throw prompt (`kind: "death"`, optional `voluntaryFailure`) with `.withVoluntaryFailure(source?: string): DeathSavingThrow` (returns the same frozen instance if unchanged).
- `concentrationSaveDc(damage: number): number`: Computes SRD 5.2.1 Concentration save DC `Math.min(30, Math.max(10, Math.floor(damage / 2)))`. Throws `RangeError` if `damage` is not a safe integer `>= 1`.
- `SavingThrow`: `AbilitySavingThrow | ConcentrationSavingThrow | DeathSavingThrow`.
- `AbilitySavingThrowContext`: Frozen, serializable `D20Test` context `{ readonly kind: "saving-throw"; readonly saveKind: "ability"; readonly ability: Ability; readonly isConcentration: boolean; readonly proficient: boolean }`.
- `DeathSavingThrowContext`: Frozen, serializable `D20Test` context `{ readonly kind: "saving-throw"; readonly saveKind: "death"; readonly proficient: boolean; readonly criticalSuccessFace: number }`.
- `SavingThrowContext`: `AbilitySavingThrowContext | DeathSavingThrowContext`.
- `SavingThrowSubject`: `{ readonly abilities?: AbilityScoreLookup; readonly proficiencyBonus?: ProficiencyBonus; readonly savingThrows?: SavingThrows }`.
- `new SavingThrowProfile(subject?: SavingThrowSubject)`: Immutable holder implementing `SavingThrowSubject` (defaults `proficiencyBonus` to `0` and `savingThrows` to `savingThrows()`).
- `profile.d20Test(save: SavingThrow): D20Test<SavingThrowContext>`: Overloaded to narrow `DeathSavingThrow` to `D20Test<DeathSavingThrowContext>` and `AbilitySavingThrow | ConcentrationSavingThrow` to `D20Test<AbilitySavingThrowContext>`. Builds a `D20Test` with ability modifier (for ability/Concentration saves), proficiency bonus when proficient, matching ability/flat bonuses, advantage/disadvantage sources, d20 floors, and frozen structured context (Concentration saves inherit `ALL_SAVES`, `Ability.CON`, and `CONCENTRATION_SAVE` modifiers). Death Saving Throws never auto-fail for absent ability scores and embed `new DeathSaveEvaluator(criticalSuccessFace)` automatically. When an ability/Concentration save lacks its ability score, returns a bare `D20Test` with `forcedOutcome` set to fail (`"No <ability> score"`), taking precedence over voluntary failure. When `voluntaryFailure` is set, sets `forcedOutcome` to fail (`voluntaryFailure.source ?? "Chose to fail"`).

### `DeathSaves` & `DeathSaveTransition`
Immutable, JSON-serializable Death Saving Throw state tracker and transition record (accepting `TargetOutcome` from `book-of-exalted-types/d20-test`).

- `DeathSaveStatus`: Closed string enum with `DYING` (`"dying"`), `STABLE` (`"stable"`), and `DEAD` (`"dead"`).
- `DeathSaveEffect`: Closed string enum with `REGAINED_HIT_POINT` (`"regained-hit-point"`), `SUCCESS` (`"success"`), `FAILURE` (`"failure"`), and `CRITICAL_FAILURE` (`"critical-failure"`).
- `deathSaves()`: Returns the shared empty frozen `DeathSaves` instance (`status: DYING`, `successes: 0`, `failures: 0`).
- `new DeathSaves(init?: DeathSavesInit)`: Constructs a frozen `DeathSaves` (`DeathSavesInit`: `{ readonly status?: DeathSaveStatus; readonly successes?: number; readonly failures?: number }`; defaults `failures` to `3` when `status === DEAD`). Enforces SRD 5.2.1 invariants (`DYING`: `0..2`/`0..2`, `STABLE`: `0`/`0`, `DEAD`: `0..2`/`3`), throwing `RangeError` otherwise.
- `tracker.applySave<TContext>(outcome: TargetOutcome<TContext>): DeathSaveTransition<TContext>`: Applies a resolved death save outcome to a `DYING` tracker (throws `RangeError` if `STABLE` or `DEAD`). Skipped or overridden outcomes add a single success or failure without critical triggers; natural 1 adds 2 failures; natural 20 (or `>= criticalSuccessFace` when `outcome.evaluator` is a `DeathSaveEvaluator`) regains 1 HP and resets `next` to `deathSaves()`; 3 successes transition to `STABLE` (`0/0`); 3 failures transition to `DEAD`.
- `tracker.applyDamage(options?: DeathSaveDamageOptions): DeathSaves`: Applies damage taken at 0 Hit Points (`DeathSaveDamageOptions`: `{ readonly critical?: boolean }`), adding `1` failure (or `2` when `critical: true`), breaking `STABLE` back to `DYING`, transitioning to `DEAD` at `3` failures, and returning the same frozen instance if already `DEAD`. Massive damage instant death belongs to the Hit Points layer.
- `tracker.stabilize(): DeathSaves`: Transitions `DYING` to `STABLE` (`0/0`), returns the same frozen instance if already `STABLE`, and throws `RangeError` if `DEAD`.
- `tracker.reset(): DeathSaves`: Returns `deathSaves()` (`DYING` `0/0`), or the same frozen instance if already reset.
- `DeathSaveTransition<TContext>`: Library-produced frozen transition record exposing `outcome`, `effect`, `previous`, `next`, and derived getters `successesAdded`, `failuresAdded`, and `hitPointsRegained`.

## Examples

```ts
import {
  Ability,
  AbilityScores,
  PartialAbilityScores,
  ProficiencyBonus,
} from "book-of-exalted-types/abilities";
import { D20TestResolver } from "book-of-exalted-types/d20-test";
import { D4 } from "book-of-exalted-types/dice";
import {
  ALL_SAVES,
  CONCENTRATION_SAVE,
  DEATH_SAVE,
  DEATH_SAVE_DC,
  DeathSaveEffect,
  DeathSaveStatus,
  SavingThrowProfile,
  SavingThrows,
  concentrationSaveDc,
  concentrationSavingThrow,
  deathSaves,
  deathSavingThrow,
  savingThrow,
  savingThrows,
} from "book-of-exalted-types/saving-throws";

const resolver = new D20TestResolver();

const warlockPaladin = new SavingThrowProfile({
  abilities: new AbilityScores({
    [Ability.STR]: 14, [Ability.DEX]: 10, [Ability.CON]: 16,
    [Ability.INT]: 10, [Ability.WIS]: 12, [Ability.CHA]: 18,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(8),
  savingThrows: savingThrows()
    .withProficiency([Ability.WIS, Ability.CHA])
    .withAbilityBonus(ALL_SAVES, Ability.CHA, { min: 1, source: "Aura of Protection" })
    .plus(ALL_SAVES, 1, "Cloak of Protection")
    .withAdvantage([Ability.INT, Ability.WIS, Ability.CHA], "Gnomish Cunning")
    .withAdvantage(CONCENTRATION_SAVE, "Eldritch Mind")
    .withFloor(CONCENTRATION_SAVE, 10, "Starry Form: Dragon"),
});

const poisonOutcome = await resolver.resolveAgainst(
  warlockPaladin.d20Test(savingThrow(Ability.CON)).plus(1, D4, "Bless"),
  15,
);
const concOutcome = await resolver.resolveAgainst(
  warlockPaladin.d20Test(concentrationSavingThrow()),
  concentrationSaveDc(25),
);
const willingFailOutcome = await resolver.resolveAgainst(
  warlockPaladin.d20Test(savingThrow(Ability.CHA).withVoluntaryFailure("Willing target")),
  15,
);

const sentientSword = new SavingThrowProfile({
  abilities: new PartialAbilityScores({
    [Ability.INT]: 16, [Ability.WIS]: 14, [Ability.CHA]: 18,
  }),
});
const autoFailStr = await resolver.resolveAgainst(
  sentientSword.d20Test(savingThrow(Ability.STR)),
  15,
);

const dragonSaves = SavingThrows.fromStatBlock({
  abilities: new AbilityScores({
    [Ability.STR]: 27, [Ability.DEX]: 10, [Ability.CON]: 25,
    [Ability.INT]: 16, [Ability.WIS]: 13, [Ability.CHA]: 23,
  }),
  proficiencyBonus: ProficiencyBonus.fromCR(17),
  savingThrows: { [Ability.DEX]: 6, [Ability.WIS]: 7 },
});

const champion = new SavingThrowProfile({
  abilities: new AbilityScores({
    [Ability.STR]: 20, [Ability.DEX]: 14, [Ability.CON]: 18,
    [Ability.INT]: 10, [Ability.WIS]: 12, [Ability.CHA]: 10,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(18),
  savingThrows: savingThrows()
    .withProficiency([Ability.STR, Ability.CON])
    .withAdvantage(DEATH_SAVE, "Defy Death")
    .withDeathSaveCriticalFace(18, "Defy Death")
    .plus(ALL_SAVES, 4, "Ally's Aura of Protection"),
});

let tracker = deathSaves();
const deathOutcome = await resolver.resolveAgainst(
  champion.d20Test(deathSavingThrow()),
  DEATH_SAVE_DC,
);
const step = tracker.applySave(deathOutcome);
tracker = step.next;
if (step.effect !== DeathSaveEffect.REGAINED_HIT_POINT) {
  tracker = tracker.applyDamage({ critical: true });
  if (tracker.status !== DeathSaveStatus.DEAD) {
    tracker = tracker.stabilize();
  }
}
```
