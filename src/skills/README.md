# `book-of-exalted-types/skills`

Immutable, serializable D&D 5e (SRD 5.2.1) skills, proficiency tiers, and ability check builders producing `D20Test` specifications.

## Imports

```ts
import {
  Skill,
  STANDARD_SKILLS,
  skill,
  isStandardSkill,
  defaultAbilityOf,
  ProficiencyTier,
  HalfProficiencyScope,
  Skills,
  skills,
  AbilityCheckTag,
  STANDARD_ABILITY_CHECK_TAGS,
  abilityCheckTag,
  isStandardAbilityCheckTag,
  RawAbilityCheck,
  SkillCheck,
  AnySkillCheck,
  abilityCheck,
  skillCheck,
  anySkillCheck,
  AbilityCheckProfile,
  type StandardSkill,
  type CustomSkill,
  type StandardAbilityCheckTag,
  type CustomAbilityCheckTag,
  type CustomSkillEntry,
  type SkillAbilityBonus,
  type SkillAbilityBonusOptions,
  type SkillAdvantageEntry,
  type SkillFlatBonus,
  type SkillFloorEntry,
  type SkillProficiencyEntry,
  type SkillsInit,
  type StatBlockSkillSpec,
  type StatBlockSkillValue,
  type StatBlockSkillsInit,
  type StatBlockSkillsMap,
  type AbilityCheck,
  type AbilityCheckContext,
  type AbilityCheckSubject,
  type AnySkillCheckCandidate,
  type ToolProficiency,
} from "book-of-exalted-types/skills";
```

## Public Interface

### `Skill`, `STANDARD_SKILLS`, & `skill()`
Branded string union covering all 18 SRD 5.2.1 standard skills (space-separated lowercase names) plus custom skills.

- `Skill`: Frozen constants `Skill.ACROBATICS` through `Skill.SURVIVAL` (including `Skill.ANIMAL_HANDLING` = `"animal handling"` and `Skill.SLEIGHT_OF_HAND` = `"sleight of hand"`). Also exported as the `Skill` union type (`StandardSkill | CustomSkill`).
- `STANDARD_SKILLS`: Frozen tuple of all 18 `StandardSkill` literals.
- `skill(name: string): Skill`: Trims, lowercases, and collapses internal whitespace to a single space in `name`, returning it as a `Skill`. Throws `RangeError` if empty after trimming.
- `isStandardSkill(value: Skill): value is StandardSkill`: Type guard checking whether `value` is one of the 18 SRD 5.2.1 skills.
- `defaultAbilityOf(value: StandardSkill): Ability`: Returns the SRD default `Ability` for a standard skill.

### `AbilityCheckTag`, `STANDARD_ABILITY_CHECK_TAGS`, & `abilityCheckTag()`
Branded string union tagging ability checks with sense or category metadata for downstream rules (such as conditions).

- `AbilityCheckTag`: Frozen constants `SIGHT` (`"sight"`), `HEARING` (`"hearing"`), `INITIATIVE` (`"initiative"`), and `SOCIAL` (`"social"`). Also exported as the `AbilityCheckTag` union type (`StandardAbilityCheckTag | CustomAbilityCheckTag`).
- `STANDARD_ABILITY_CHECK_TAGS`: Frozen tuple of all 4 `StandardAbilityCheckTag` literals.
- `abilityCheckTag(name: string): AbilityCheckTag`: Trims, lowercases, and collapses internal whitespace to a single space in `name`. Throws `RangeError` if empty after trimming.
- `isStandardAbilityCheckTag(value: AbilityCheckTag): value is StandardAbilityCheckTag`: Type guard checking whether `value` is one of the 4 standard ability check tags.

### `ProficiencyTier`, `HalfProficiencyScope`, & `Skills`
Immutable, JSON-serializable proficiency and custom-skill configuration usable for both player characters and monsters.

- `ProficiencyTier`: Closed string enum with `NONE` (`"none"`), `HALF` (`"half"`), `PROFICIENT` (`"proficient"`), and `EXPERTISE` (`"expertise"`).
- `HalfProficiencyScope`: Closed string enum controlling default half proficiency: `NONE` (`"none"`), `SKILLS` (`"skills"`, SRD 5.2.1 Jack of All Trades), and `ALL_CHECKS` (`"all-checks"`, also applies to raw ability checks).
- `skills()`: Returns an empty frozen `Skills` instance.
- `new Skills(init?: SkillsInit)`: Constructs a deeply frozen `Skills` instance (`SkillsInit`: `{ readonly proficiencies?: readonly SkillProficiencyEntry[]; readonly customSkills?: readonly CustomSkillEntry[]; readonly defaultHalfProficiency?: HalfProficiencyScope; readonly abilityBonuses?: readonly SkillAbilityBonus[]; readonly flatBonuses?: readonly SkillFlatBonus[]; readonly advantageSources?: readonly SkillAdvantageEntry[]; readonly disadvantageSources?: readonly SkillAdvantageEntry[]; readonly floors?: readonly SkillFloorEntry[]; readonly proficientFloors?: readonly D20Floor[] }`, where `D20Floor` is from `book-of-exalted-types/d20-test`). Throws `RangeError` for duplicate skills, invalid min/flat/floor values, standard skills in `customSkills`, or empty skill names; omits `NONE` proficiency and `0`-value flat entries.
- `Skills.fromStatBlock(init: StatBlockSkillsInit): Skills`: Decomposes a monster/NPC stat block's skill bonuses (`StatBlockSkillsInit`: `{ readonly abilities: AbilityScores; readonly proficiencyBonus: ProficiencyBonus; readonly skills: StatBlockSkillsMap; readonly source?: string }`, where `StatBlockSkillsMap` maps skills to `StatBlockSkillValue` = `number | StatBlockSkillSpec`, and `StatBlockSkillSpec` is `{ readonly bonus: number; readonly defaultAbility?: Ability; readonly source?: string }`) into `EXPERTISE`, `PROFICIENT`, or `NONE` (never `HALF`) plus any non-zero residual flat bonus (labeled with per-entry `source`, falling back to `init.source`, then `"Stat Block"`). Custom skills require `defaultAbility` and are always registered in `customSkills`; standard skills reject `defaultAbility` (matching `withCustomSkill`). Returns `skills()` for an empty map; throws `RangeError` for duplicates, empty skills, missing/disallowed `defaultAbility`, non-safe-integer bonuses, or safe-integer overflow.
- `skillSet.proficiencies: readonly SkillProficiencyEntry[]`: Frozen list of non-`NONE` `{ skill, tier }` entries.
- `skillSet.customSkills: readonly CustomSkillEntry[]`: Frozen list of registered `{ skill, defaultAbility }` custom skill entries.
- `skillSet.defaultHalfProficiency: HalfProficiencyScope`: Default half-proficiency scope (defaults to `HalfProficiencyScope.NONE`).
- `skillSet.abilityBonuses: readonly SkillAbilityBonus[]`: Frozen list of `{ skill, ability, min?, source? }` additional ability modifiers dynamically read from `AbilityScores` (e.g., Cleric Thaumaturge, Druid Magician).
- `skillSet.flatBonuses: readonly SkillFlatBonus[]`: Frozen list of non-zero `{ skill, value, source? }` flat skill bonuses and penalties.
- `skillSet.advantageSources: readonly SkillAdvantageEntry[]`: Frozen list of `{ skill, source? }` unconditional skill advantage sources.
- `skillSet.disadvantageSources: readonly SkillAdvantageEntry[]`: Frozen list of `{ skill, source? }` unconditional skill disadvantage sources.
- `skillSet.floors: readonly SkillFloorEntry[]`: Frozen list of `{ skill, minValue, source? }` per-skill minimum d20 roll floors (e.g., Silver Tongue).
- `skillSet.proficientFloors: readonly D20Floor[]`: Frozen list of `{ minValue, source? }` minimum d20 roll floors (`D20Floor` from `book-of-exalted-types/d20-test`) applied to checks with `PROFICIENT` or `EXPERTISE` proficiency or tool proficiency (e.g., Rogue Reliable Talent).
- `skillSet.proficiency(target: Skill): ProficiencyTier`: Returns the effective proficiency tier for `target`: its explicit entry if set, otherwise `ProficiencyTier.HALF` when `defaultHalfProficiency` is not `NONE`, otherwise `ProficiencyTier.NONE`. Throws `RangeError` for an empty skill name.
- `skillSet.defaultAbility(target: Skill): Ability | undefined`: Returns the SRD default `Ability` for a standard skill, the registered `defaultAbility` for a custom skill, or `undefined` if unregistered. Throws `RangeError` for an empty skill name.
- `skillSet.withProficiency(target: Skill | readonly Skill[], tier?: ProficiencyTier): Skills`: Updates or removes the explicit proficiency entry or entries for one skill or an array of skills (`tier` defaults to `ProficiencyTier.PROFICIENT`; setting `NONE` removes any explicit entry, falling back to `HALF` if `defaultHalfProficiency` is enabled; duplicate entries are silently deduplicated; an empty array is a no-op), preserving existing entry order, appending new skills in array order, and returning the same frozen instance if unchanged. Throws `RangeError` for an empty skill name.
- `skillSet.withCustomSkill(target: Skill, defaultAbility: Ability): Skills`: Registers or updates a custom skill's default `Ability` (preserving entry order, or returning the same frozen instance if unchanged). Throws `RangeError` if `target` is empty or a standard skill.
- `skillSet.withDefaultHalfProficiency(scope?: HalfProficiencyScope): Skills`: Sets `defaultHalfProficiency` (defaults to `HalfProficiencyScope.SKILLS`), or returns the same frozen instance if unchanged.
- `skillSet.withAbilityBonus(target: Skill, ability: Ability, options?: SkillAbilityBonusOptions): Skills`: Appends an additional ability modifier for `target` (`SkillAbilityBonusOptions`: `{ readonly min?: number; readonly source?: string }`; omitted `source` defaults to `ability` on the produced `D20Test` modifier). Throws `RangeError` for an empty skill name or non-safe-integer `min`.
- `skillSet.plus(target: Skill, value: number, source?: string): Skills`: Appends a flat bonus for `target` (returns the same frozen instance when `value` is `0`). Throws `RangeError` for an empty skill name or non-safe-integer `value`.
- `skillSet.minus(target: Skill, value: number, source?: string): Skills`: Appends a negated flat modifier (`-value`) for `target` (returns the same frozen instance when `value` is `0`). Throws `RangeError` for an empty skill name or non-safe-integer `value`.
- `skillSet.withAdvantage(target: Skill | readonly Skill[], source?: string): Skills`: Appends unconditional advantage for one skill or an array of skills (duplicate entries are silently deduplicated; empty array returns the same frozen instance). Throws `RangeError` for an empty skill name.
- `skillSet.withDisadvantage(target: Skill | readonly Skill[], source?: string): Skills`: Appends unconditional disadvantage for one skill or an array of skills (duplicate entries are silently deduplicated; empty array returns the same frozen instance). Throws `RangeError` for an empty skill name.
- `skillSet.withFloor(target: Skill, minValue: number, source?: string): Skills`: Appends a per-skill d20 floor (`1..20`) for `target`. Throws `RangeError` for an empty skill name or `minValue` that is non-safe-integer or outside `1..20`.
- `skillSet.withProficientFloor(minValue: number, source?: string): Skills`: Appends a d20 floor (`1..20`) applied to checks with `PROFICIENT` or `EXPERTISE` proficiency or tool proficiency (e.g., Rogue Reliable Talent). Throws `RangeError` for `minValue` that is non-safe-integer or outside `1..20`.

### `AbilityCheck` & `AbilityCheckProfile`
Reusable, serializable check prompts evaluated against an `AbilityCheckSubject` into `D20Test<AbilityCheckContext>` specs for async resolution via `D20TestResolver`.

- `ToolProficiency`: `{ readonly source?: string }` representing proficiency with a relevant tool on an ability check.
- `AnySkillCheckCandidate`: `Skill | SkillCheck`.
- `new RawAbilityCheck(ability: Ability, toolProficiency?: ToolProficiency, tags?: readonly AbilityCheckTag[])` / `abilityCheck(ability: Ability)`: Frozen raw ability check (`kind: "ability"`, `ability`, optional `toolProficiency`, frozen `tags`) with `.withToolProficiency(source?: string): RawAbilityCheck` and `.withTag(tag: AbilityCheckTag | readonly AbilityCheckTag[]): RawAbilityCheck`.
- `new SkillCheck(target: Skill, ability?: Ability, toolProficiency?: ToolProficiency, tags?: readonly AbilityCheckTag[])` / `skillCheck(target: Skill, ability?: Ability)`: Frozen skill check (`kind: "skill"`, `skill`, optional `ability` override, optional `toolProficiency`, frozen `tags`) with `.withToolProficiency(source?: string): SkillCheck` and `.withTag(tag: AbilityCheckTag | readonly AbilityCheckTag[]): SkillCheck`. Throws `RangeError` for an empty skill name.
- `new AnySkillCheck(checks: readonly AnySkillCheckCandidate[], ability?: Ability)` / `anySkillCheck(checks: readonly AnySkillCheckCandidate[], ability?: Ability)`: Frozen multi-skill check (`kind: "any-skill"`, `checks: readonly SkillCheck[]`) normalizing `Skill` entries to `SkillCheck` and overwriting child `ability` when a shared `ability` is provided (preserving child `toolProficiency` and `tags`), with `.withToolProficiency(source?: string): AnySkillCheck` and `.withTag(tag: AbilityCheckTag | readonly AbilityCheckTag[]): AnySkillCheck` (returning the same frozen instance if unchanged). Throws `RangeError` for an empty `checks` array or empty skill name.
- `AbilityCheck`: Discriminated union `RawAbilityCheck | SkillCheck | AnySkillCheck`.
- `AbilityCheckSubject`: Interface `{ readonly abilities: AbilityScores; readonly proficiencyBonus: ProficiencyBonus; readonly skills: Skills }`.
- `AbilityCheckContext`: Frozen, serializable `D20Test` context `{ readonly kind: "ability-check"; readonly ability: Ability; readonly skill?: Skill; readonly proficiencyTier: ProficiencyTier; readonly toolProficiency?: ToolProficiency; readonly tags: readonly AbilityCheckTag[] }` (`proficiencyTier` preserves the underlying check/skill tier even when `toolProficiency` is present).
- `new AbilityCheckProfile(subject: AbilityCheckSubject)`: Immutable holder implementing `AbilityCheckSubject`.
- `profile.d20Test(check: AbilityCheck): D20Test<AbilityCheckContext>`: Builds a `D20Test` with ability modifier, half/full/expertise/tool proficiency bonus (SRD 5.2.1 tool+skill synergy adds Proficiency Bonus at most once, replaces half proficiency, grants Advantage when proficient or expert in the skill, and activates `proficientFloors`), matching skill ability/flat bonuses, skill advantage/disadvantage sources, per-skill and proficient d20 floors, and frozen structured context. For `AnySkillCheck`, evaluates all candidates eagerly, ranks by exact expected value (including advantage/disadvantage, d20 floors, flat/ability modifiers, and per-candidate tool+skill synergy), and breaks exact ties by candidate declaration order. Uses the skill's registered default ability unless overridden, throwing `RangeError` if an unregistered custom skill is checked without an explicit `ability`.
- `profile.passiveScore(check: AbilityCheck): number`: Computes the deterministic passive score `Math.max(floor, 10 + advAdj) + flatBonus` (or `10 + advAdj + flatBonus` when no floor applies), where `advAdj` is `+5` for net Advantage, `-5` for net Disadvantage, or `0` otherwise, `floor` is the highest active d20 floor's `minValue` (clamping the passive base even with Disadvantage), and `flatBonus` is the sum of ability, proficiency/tool, and skill modifiers. For `AnySkillCheck`, evaluates all candidates eagerly and returns the highest passive score across candidates.

## Examples

```ts
import { Ability, AbilityScores, ProficiencyBonus } from "book-of-exalted-types/abilities";
import { D20TestResolver } from "book-of-exalted-types/d20-test";
import {
  AbilityCheckProfile,
  AbilityCheckTag,
  HalfProficiencyScope,
  ProficiencyTier,
  Skill,
  Skills,
  abilityCheck,
  abilityCheckTag,
  anySkillCheck,
  skill,
  skillCheck,
  skills,
} from "book-of-exalted-types/skills";

const sailing = skill("Sailing");

const profile = new AbilityCheckProfile({
  abilities: new AbilityScores({
    [Ability.STR]: 16, [Ability.DEX]: 18, [Ability.CON]: 14,
    [Ability.INT]: 12, [Ability.WIS]: 15, [Ability.CHA]: 10,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(5),
  skills: skills()
    .withCustomSkill(sailing, Ability.WIS)
    .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
    .withProficiency([sailing, Skill.DECEPTION])
    .withDefaultHalfProficiency(HalfProficiencyScope.SKILLS)
    .withAbilityBonus(Skill.ARCANA, Ability.WIS, { min: 1, source: "Thaumaturge" })
    .plus(Skill.STEALTH, 2, "Gloves")
    .withAdvantage(Skill.STEALTH, "Boots of Elvenkind")
    .withFloor(Skill.PERSUASION, 10, "Silver Tongue")
    .withProficientFloor(10, "Reliable Talent"),
});

const stealth = profile.d20Test(skillCheck(Skill.STEALTH)); // DEX +4, Expertise +6, Gloves +2, Advantage, Floor 10
const primalStealth = profile.d20Test(skillCheck(Skill.STEALTH, Ability.STR));
const athletics = profile.d20Test(skillCheck(Skill.ATHLETICS)); // receives half PB (+1)
const arcana = profile.d20Test(skillCheck(Skill.ARCANA)); // INT +1, half PB +1, WIS +2
const initiative = profile.d20Test(abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE));
const spotAndListen = profile.d20Test(
  skillCheck(Skill.PERCEPTION).withTag([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]),
);
const scentTrack = profile.d20Test(skillCheck(Skill.SURVIVAL).withTag(abilityCheckTag("Smell")));
const lockpick = profile.d20Test(abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools")); // DEX +4, PB +3, Floor 10
const sailTest = profile.d20Test(skillCheck(sailing).withToolProficiency("Navigator's Tools")); // WIS +2, PB +3, Advantage, Floor 10
const escapeGrapple = profile.d20Test(anySkillCheck([Skill.ACROBATICS, Skill.ATHLETICS])); // DEX Acrobatics (+5) beats STR Athletics (+4)
const disarmTrap = profile.d20Test(
  anySkillCheck([Skill.INVESTIGATION, Skill.SLEIGHT_OF_HAND]).withToolProficiency("Thieves' Tools"),
);
const passivePerception = profile.passiveScore(skillCheck(Skill.PERCEPTION)); // 10 + WIS (+2) + half PB (+1) = 13

const dragonSkills = Skills.fromStatBlock({
  abilities: new AbilityScores({
    [Ability.STR]: 27, [Ability.DEX]: 10, [Ability.CON]: 25,
    [Ability.INT]: 16, [Ability.WIS]: 13, [Ability.CHA]: 21,
  }),
  proficiencyBonus: ProficiencyBonus.fromCR(17),
  skills: {
    [Skill.PERCEPTION]: 13, // WIS (+1) + Expertise (+12)
    [Skill.STEALTH]: 6,     // DEX (+0) + Proficiency (+6)
    [sailing]: { bonus: 8, defaultAbility: Ability.WIS, source: "Trait" },
  },
}).withAdvantage(Skill.PERCEPTION, "Keen Sight");

const outcome = await new D20TestResolver().resolveAgainst(stealth, 15);
```
