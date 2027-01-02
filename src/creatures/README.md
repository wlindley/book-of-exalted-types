# `book-of-exalted-types/creatures`

Immutable, JSON-serializable D&D 5e (SRD 5.2.1) creature and object primitives and entities.

## Imports

```ts
import {
  ALL_ACTIVE_EFFECT_KINDS,
  ALL_D20_MODIFIER_SCOPES,
  ALL_OBJECT_MATERIALS,
  ALL_OBJECT_RESILIENCES,
  ALL_SIZES,
  ALL_SPEED_MODIFIER_MODES,
  AcBonusEffect,
  AcFormulaEffect,
  ActiveEffectBase,
  ActiveEffectKind,
  ActiveEffects,
  CompositeEffect,
  Creature,
  CreatureType,
  CustomActiveEffect,
  D20ModifierEffect,
  D20ModifierScope,
  FlatSpeedModifierEffect,
  GameObject,
  HiddenEffect,
  Loadout,
  MultiplySpeedModifierEffect,
  ObjectMaterial,
  ObjectResilience,
  STANDARD_CREATURE_TYPES,
  STANDARD_SENSES,
  Sense,
  Senses,
  ShapeShiftEquipmentMode,
  ShapeShiftProficiencyMode,
  ShapeShiftRule,
  Size,
  Speed,
  SpeedModifierMode,
  TemporaryHpChoice,
  ZeroSpeedModifierEffect,
  acBonus,
  acFormula,
  activeEffects,
  activeEffectsD20Interceptor,
  compositeEffect,
  creature,
  creatureType,
  customEffect,
  d20Modifier,
  flatSpeedModifier,
  gameObject,
  hiddenEffect,
  hitDieOf,
  isStandardCreatureType,
  isStandardSense,
  loadout,
  multiplySpeedModifier,
  objectArmorClass,
  objectHitPointDice,
  objectHitPoints,
  sense,
  senses,
  sizeRank,
  spaceFeetOf,
  speed,
  zeroSpeedModifier,
  type AcBonusEffectInit,
  type AcFormulaEffectInit,
  type ActiveConcentration,
  type ActiveConcentrationInit,
  type ActiveEffect,
  type ActiveEffectAttackContext,
  type ActiveEffectD20Snapshot,
  type ActiveEffectFilter,
  type ActiveEffectInput,
  type ActiveEffectMetadataInit,
  type ActiveEffectSnapshot,
  type ActiveEffectSubject,
  type ActiveEffectsInit,
  type ActiveEffectsInterceptorOptions,
  type ActiveShapeShift,
  type CompositeEffectInit,
  type CreatureFormSnapshot,
  type CreatureInit,
  type CreatureStatBlockInit,
  type CustomActiveEffectInit,
  type CustomCreatureType,
  type CustomSense,
  type D20ModifierEffectInit,
  type Damageable,
  type EffectiveSpeed,
  type EffectiveSpeedOptions,
  type FlatSpeedModifierEffectInit,
  type GameObjectInit,
  type HiddenEffectInit,
  type LoadoutInit,
  type MultiplySpeedModifierEffectInit,
  type ObjectSize,
  type SenseEntry,
  type SensesInit,
  type SerializedDicePool,
  type ShapeShiftRuleInit,
  type ShapeShiftTemporaryHp,
  type SpeedAdjustment,
  type SpeedInit,
  type SpeedModifierEffect,
  type StandardCreatureType,
  type StandardSense,
  type WildShapeOptions,
  type ZeroSpeedModifierEffectInit,
} from "book-of-exalted-types/creatures";
```

(`DicePool` and `Die` are imported from `book-of-exalted-types/dice`; `Ability`, `AbilityScores`, `PartialAbilityScores`, and `ProficiencyBonus` are imported from `book-of-exalted-types/abilities`; `Skill`, `Skills`, `StatBlockSkillsMap`, and `AbilityCheckSubject` are imported from `book-of-exalted-types/skills`; `DeathSaves`, `SavingThrows`, `StatBlockSavingThrowsMap`, and `SavingThrowSubject` are imported from `book-of-exalted-types/saving-throws`; `DamageDefenses`, `DefenseSubject`, and `HitPoints` are imported from `book-of-exalted-types/defenses`; `Duration`, `DurationInput`, `RestType`, `TimeDurationSpec`, `TimedEffect`, and `TurnPhase` are imported from `book-of-exalted-types/duration`; `Condition`, `ConditionImmunityEntry`, `Conditions`, and `ConditionSubject` are imported from `book-of-exalted-types/conditions`; `Armor`, `ArmorClassBonus`, `ArmorClassFormula`, `ArmorClassResult`, `EquipmentProficiencies`, `Shield`, `Tool`, `Weapon`, and `WeaponTarget` are imported from `book-of-exalted-types/equipment`.)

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

### `Speed`, `speed()`, & `EffectiveSpeed`
- `new Speed(init: SpeedInit)` / `speed(walk?: number)`: Immutable, JSON-serializable movement speeds (`walk: number` plus optional `burrow?`, `climb?`, `fly?`, `swim?: number` as non-negative safe integers in feet, omitting absent modes; `hover: boolean`, throwing `RangeError` if `hover` is `true` when `fly === undefined`, while allowing `fly: 0` with `hover: true`).
- Fluent updaters returning the same frozen instance on no-op: `withWalk(feet)`, `withBurrow(feet)`/`withoutBurrow()`, `withClimb(feet)`/`withoutClimb()`, `withFly(feet, hover?: boolean)`/`withoutFly()` (clearing `hover`), `withSwim(feet)`/`withoutSwim()`.
- `speed.effective(options?: EffectiveSpeedOptions): EffectiveSpeed`: Applies `flatDelta`, uniform `reduction` (clamped at `≥ 0`), `multiplier` (floored via `Math.floor`), or `zero: true` across present speeds, omitting absent special modes and preserving `hover` even when effective `fly` is `0`.

### `Sense`, `STANDARD_SENSES`, `sense()`, `Senses`, & `senses()`
- Branded string union (`StandardSense | CustomSense`) with frozen SRD 5.2.1 constants (`BLINDSIGHT`, `DARKVISION`, `TREMORSENSE`, `TRUESIGHT`), `STANDARD_SENSES`, `sense(name)`, and `isStandardSense(value)`.
- `new Senses(init: SensesInit)` / `senses()`: Immutable, JSON-serializable collection of deduplicated `{ sense, range }` (`SenseEntry`, safe integer `range >= 1` in feet) with `has(target)`, `rangeOf(target)` (`0` when absent), `with(target, range)`, and `without(target)`.

### `Loadout` & `loadout()`
- `new Loadout(init: LoadoutInit)` / `loadout()`: Immutable, JSON-serializable equipment & AC configuration (`armor?`, `shield?`, `weapons`, `tools`, `proficiencies`, `armorClassFormulas`, `armorClassBonuses`). Validates formula bounds and bonus integrality eagerly, deduplicates weapons by `id` and normalized tools, and omits `0`-value bonuses.
- Fluent builders returning the same frozen instance on no-op: `withArmor(armor)`, `withoutArmor()`, `withShield(shield)`, `withoutShield()`, `withWeapon(target: Weapon | readonly Weapon[])`, `withoutWeapon(target: WeaponTarget | readonly WeaponTarget[])`, `withTool(target: Tool | readonly Tool[])`, `withoutTool(target: Tool | readonly Tool[])`, `withProficiencies(proficiencies)`, `withArmorClassFormula(formula)`, `plusArmorClass(value, source?)`, `minusArmorClass(value, source?)`.
- `loadout.armorClassBreakdown(abilities: AbilityScores): ArmorClassResult`: Computes full Armor Class breakdown via `calculateArmorClass`.
- `loadout.speedPenaltyFor(abilities: AbilityScores): number`: Returns heavy armor Strength speed penalty (`0` or `10`).

### `Creature` & `creature()`
- `new Creature(init: CreatureInit)` / `creature(init: CreatureInit)`: Constructs a frozen, JSON-serializable `Creature` implementing `Damageable`, `AbilityCheckSubject`, `SavingThrowSubject`, and `ConditionSubject`. Validates non-empty trimmed `id` and `name`, normalizes `type` (defaults to `CreatureType.HUMANOID`) and deduplicated `tags`, and defaults `size` (`Size.MEDIUM`), `skills`, `savingThrows`, `damageDefenses`, `deathSaves`, `conditions`, `effects` (empty `ActiveEffects`), `speed` (`30` ft walking), `senses` (empty), and `loadout` (empty), plus optional `concentration?: ActiveConcentration` (`{ effectId, source?, duration }`, omitting absent `concentration` and `source` in JSON).
- **Derived Properties**: `armorClassBreakdown` (incorporating `effects.acBonuses` and `effects.acFormulas`), `armorClass`, `armorSpeedPenalty`, `effectiveSpeed` (combining `armorSpeedPenalty`, `conditions`, and `effects.speedAdjustment`), and `isShapeShifted`.
- **Fluent Updaters** (returning the same frozen instance on no-op): `withName`, `withSize`, `withType`, `withTags`, `withAbilities`, `withProficiencyBonus`, `withSkills`, `withSavingThrows`, `withHitPoints`, `withDamageDefenses`, `withDeathSaves`, `withConditions`, `withEffects`, `withConcentration(init: ActiveConcentrationInit)`, `withoutConcentration`, `withSpeed`, `withSenses`, `withLoadout`.
- **Unified Duration Ticking** (updating `conditions`, `effects`, and `concentration`, returning the same frozen instance on no-op): `advanceTime(spec)`, `advanceTurn(actorId, phase)`, `finishRest(rest)`, `endConcentration(casterId, effectId?)` (also clearing `concentration` when `casterId === creature.id` and `effectId` matches or is omitted).
- `creature.shapeShift(form: Creature, rule: ShapeShiftRule): Creature` & `creature.revertForm(): Creature`: Applies a single-overlay shape-shift storing `baseForm: CreatureFormSnapshot` in `activeForm` (excluding stale live HP/conditions/effects/concentration/deathSaves), swapping `conditionImmunities` while keeping active conditions, effects, and concentration, and restoring `baseForm` on revert while carrying over live HP (optionally clearing Temp HP), conditions, effects, concentration, and death saves. Because `HitPoints` stores a single untagged `temporary` value, `clearTemporaryOnRevert` clears remaining Temporary Hit Points whenever the form's Temporary Hit Points were taken and cannot distinguish Temporary Hit Points later replaced by a separate mid-shift source.
- `Creature.fromStatBlock(init: CreatureStatBlockInit): Creature`: Constructs a monster/NPC from SRD 5.2.1 stat-block fields—defaulting numeric `hitPoints` to `ZeroHpRule.INSTANT_DEATH`, auto-granting equipment proficiencies for listed gear, decomposing `skills` and `savingThrows` via `fromStatBlock`, applying optional `conditionImmunities`, and reconciling `armorClass` via a Natural Armor formula (unarmored with no explicit AC formulas and above base, allowing shields) or a signed residual `ArmorClassBonus` (armored, explicit formulas, or below base).

### `ShapeShiftRule`, `ActiveShapeShift`, & `CreatureFormSnapshot`
- `new ShapeShiftRule(init?: ShapeShiftRuleInit)`: Declarative, JSON-serializable shape-shifting policy (`retainCreatureType`, `retainMentalAbilities`, `proficiencyMode: ShapeShiftProficiencyMode` (`"replace" | "merge-higher"`), `equipmentMode: ShapeShiftEquipmentMode` (`"replace" | "keep"`), `temporaryHp: ShapeShiftTemporaryHp` (`"none" | "form-max" | number`), `temporaryHpChoice: TemporaryHpChoice` (`"higher" | "replace" | "keep"`), `grantTemporaryHpOnReshift` (throws `RangeError` when `false` without a non-empty `source`), `clearTemporaryOnRevert`, `endsAtZeroTemporaryHp`, `source?`).
- In `"merge-higher"` proficiency mode, the creature keeps its own `proficiencyBonus`, merges higher skill/saving-throw proficiencies (including `ALL_SAVES`), and applies a positive stat-block flat delta when the target form's total skill or save modifier still exceeds the merged total (structural `advantage`/`disadvantage`/`floors`/`abilityBonuses` on the target form are not copied).
- Built-in SRD 5.2.1 presets: `ShapeShiftRule.POLYMORPH`, `ShapeShiftRule.TRUE_POLYMORPH`, `ShapeShiftRule.SHAPECHANGE` (single-overlay form switching with `grantTemporaryHpOnReshift: false` and `equipmentMode: ShapeShiftEquipmentMode.REPLACE` by default; pass `new ShapeShiftRule({ ...ShapeShiftRule.SHAPECHANGE, equipmentMode: ShapeShiftEquipmentMode.KEEP })` when worn gear resizes to fit the new form), and `ShapeShiftRule.wildShape(options?: WildShapeOptions)` (defaults `temporaryHp` to `"none"`).

### `ActiveEffect` Primitives
- `ActiveEffectKind` & `ALL_ACTIVE_EFFECT_KINDS`: Closed enum (`AC_BONUS = "ac-bonus"`, `AC_FORMULA = "ac-formula"`, `SPEED_MODIFIER = "speed-modifier"`, `D20_MODIFIER = "d20-modifier"`, `HIDDEN = "hidden"`, `COMPOSITE = "composite"`, `CUSTOM = "custom"`) and frozen tuple.
- `SpeedModifierMode` & `ALL_SPEED_MODIFIER_MODES`: Closed enum (`FLAT = "flat"`, `MULTIPLY = "multiply"`, `SET_ZERO = "set-zero"`) and frozen tuple.
- `D20ModifierScope` & `ALL_D20_MODIFIER_SCOPES`: Closed enum (`ATTACKS_BY = "attacks-by"`, `ATTACKS_AGAINST = "attacks-against"`, `SAVES = "saves"`, `ABILITY_CHECKS = "ability-checks"`) and frozen tuple.
- `ActiveEffectBase`: Abstract immutable base class implementing `TimedEffect` (`book-of-exalted-types/duration`) with shared `ActiveEffectMetadataInit` fields (optional trimmed `id`, `source`, `originId`, and `duration`, defaulting to `INDEFINITE_DURATION`), plus fluent metadata builders (`withId`, `withSource`, `withOrigin`, `withDuration`) and structural `equals(other)`.
- `acBonus(value: number): AcBonusEffect` / `new AcBonusEffect(init: AcBonusEffectInit)`: Frozen AC bonus/penalty effect accepting any safe integer (including `0`, normalized via `+ 0`), e.g. `acBonus(5).withSource("Shield").withDuration(...)`.
- `acFormula(formula: ArmorClassFormula): AcFormulaEffect` / `new AcFormulaEffect(init: AcFormulaEffectInit)`: Frozen temporary AC formula effect (e.g., *Mage Armor* `13 + DEX` with `requiresUnarmored: true`, or *Barkskin* `base: 17, abilities: []`), validating/freezing `formula` and defaulting `label` to `source` when evaluated in `ActiveEffects.acFormulas`.
- `flatSpeedModifier(value: number): FlatSpeedModifierEffect` (`new FlatSpeedModifierEffect(init: FlatSpeedModifierEffectInit)`) / `multiplySpeedModifier(value: number): MultiplySpeedModifierEffect` (`new MultiplySpeedModifierEffect(init: MultiplySpeedModifierEffectInit)`) / `zeroSpeedModifier(): ZeroSpeedModifierEffect` (`new ZeroSpeedModifierEffect(init: ZeroSpeedModifierEffectInit)`): Frozen speed modifier subclasses (`SpeedModifierEffect`). `FlatSpeedModifierEffect` accepts any safe integer (including `0`) plus optional `withStackingGroup(group)` and `withCap(cap, group)` so multiple hits from non-stacking sources (such as SRD 5.2.1 `Slow` mastery `-10 ft`) share a named group whose combined delta is clamped to the tightest cap. When combined onto `Speed`, operators apply in order: `(base + flatDelta - armorAndExhaustionReduction)` clamped at `≥ 0`, then multiplied by the product of all `MULTIPLY` effects and rounded down (`Math.floor`), with any `SET_ZERO` effect overriding to `0`.
- `d20Modifier(scope: D20ModifierScope): D20ModifierEffect` / `new D20ModifierEffect(init: D20ModifierEffectInit)`: Frozen fluent D20 modifier storing a `DicePool` (`bonus`, updated via `plus`/`minus` accepting `number | DicePool`, with `0` allowed as a no-op; serializable via `SerializedDicePool`), boolean flags (`withAdvantage`, `withDisadvantage`, `withRequireTargetCanSee`, `withRequireActiveSpeed`, `withConsumeOnUse` — stored metadata for orchestrators like `combat` to consume after resolution), and non-empty deduplicated filters (`withAbilities`, `withSkills`, `withTools`, `withTarget`, `withExcludedActor`) — covering `Dodge`, `Sap`, `Vex`, `Help`, *Bless*, *Bane*, and *Guidance*.
- `hiddenEffect(stealthDc: number): HiddenEffect` / `new HiddenEffect(init: HiddenEffectInit)`: Frozen hidden-status effect recording `stealthDc` (paired with `Condition.INVISIBLE` `source: "Hide"`).
- `compositeEffect(effects: ActiveEffectInput | readonly ActiveEffectInput[]): CompositeEffect` / `new CompositeEffect(init: CompositeEffectInit)`: Frozen non-empty bundle of effects sharing one `id`, `source`, `originId`, and `duration` (e.g. *Haste*, *Slow*, `Dodge`) with fluent `.with(target)`. Derived `ActiveEffects` getters recursively flatten composite bundles, inheriting parent `source`/`originId` when omitted on child effects, while top-level `has`/`effect`/`without` and duration ticking act on the bundle atomically (child `id` and `duration` are ignored).
- `customEffect(effectId: string): CustomActiveEffect` / `new CustomActiveEffect(init: CustomActiveEffectInit)`: Frozen escape-hatch effect carrying trimmed `effectId` and optional deeply frozen JSON `data` via `withData(data)` / `withoutData()`.
- `activeEffects()` / `new ActiveEffects(init: ActiveEffectsInit)`: Immutable, JSON-serializable collection of `ActiveEffect` entries (accepting `ActiveEffectInput` instances or plain `ActiveEffectSnapshot` JSON payloads, replacing matching `id` in place or deduplicating id-less entries via `equals`), exposing derived `acBonuses`, `acBonus`, `acFormulas`, `hidden` (highest `stealthDc`), and `speedAdjustment: SpeedAdjustment` (`{ flatDelta, multiplier, zero }`), lookups `has(id)` / `effect(id)`, fluent builders `with(target: ActiveEffectInput | readonly ActiveEffectInput[])` / `without(id | filter: ActiveEffectFilter)` (where `string` removes by `id` and `ActiveEffectFilter` matches `{ kind?, source?, originId? }`), and shared `Duration` expiry methods `advanceTime(spec)`, `advanceTurn(actorId, phase)`, `finishRest(rest)`, and `endConcentration(casterId, effectId?)`.
- `activeEffectsD20Interceptor([extract,] options?: ActiveEffectsInterceptorOptions)`: `D20TestInterceptor` (`book-of-exalted-types/d20-test`) applying matching `D20ModifierEffect` entries (including those nested inside `CompositeEffect` bundles) from `actor.effects` (`ATTACKS_BY`, `SAVES`, `ABILITY_CHECKS`) and `target.effects` (`ATTACKS_AGAINST`) to a `D20Test` — injecting Advantage, Disadvantage, flat bonuses, and dice bonuses from `DicePool` with source provenance while filtering on `abilities`, `skills`, `tools` (ability checks only), `targetId`, `excludeActorId`, `requireTargetCanSee` (omitted `targetCanSeeActor` defaults to visible), and `requireActiveSpeed` (omitted `effectiveSpeed` defaults to active). Accepts an `ActiveEffectD20Snapshot` (`{ test: AbilityCheckContext | SavingThrowContext | ActiveEffectAttackContext, actor?, target?, tool?, targetCanSeeActor? }`) directly or via an `extract` callback, with `Creature` satisfying `ActiveEffectSubject`.

### `GameObject` & `gameObject()`
- `new GameObject(init: GameObjectInit)` / `gameObject(init: GameObjectInit)`: Constructs a frozen, JSON-serializable inanimate or sentient object implementing `Damageable` and `SavingThrowSubject`. Defaults numeric `hitPoints` to `ZeroHpRule.INSTANT_DEATH` and `damageDefenses` to `objectDefenses()` (Poison & Psychic immunity, supporting `.withDamageThreshold(...)`), omits `abilities` and `senses` by default, and accepts optional `PartialAbilityScores` and `Senses` for Sentient Magic Items.
- **Derived Properties**: `isDestroyed` (`hitPoints.current === 0`).
- **Fluent Updaters** (returning the same frozen instance on no-op): `withName`, `withSize`, `withArmorClass`, `withHitPoints`, `withDamageDefenses`, `withAbilities`, `withoutAbilities`, `withSenses`, `withoutSenses`.

### `ObjectMaterial`, `ObjectResilience`, `objectArmorClass()`, `objectHitPoints()`, & `objectHitPointDice()`
- `ObjectMaterial` & `ALL_OBJECT_MATERIALS`: Closed enum and frozen tuple of the 12 SRD 5.2.1 object substances (`CLOTH` through `ADAMANTINE`).
- `ObjectResilience` & `ALL_OBJECT_RESILIENCES`: Closed enum (`FRAGILE`, `RESILIENT`) and frozen tuple.
- `ObjectSize`: `Size.TINY | Size.SMALL | Size.MEDIUM | Size.LARGE` (per SRD 5.2.1, Huge and Gargantuan objects are divided into Large or smaller sections).
- `objectArmorClass(material: ObjectMaterial): number`: Returns SRD 5.2.1 suggested object AC (`11`–`23`).
- `objectHitPoints(size: ObjectSize, resilience: ObjectResilience): HitPoints`: Returns SRD 5.2.1 average object `HitPoints` (`ZeroHpRule.INSTANT_DEATH`).
- `objectHitPointDice(size: ObjectSize, resilience: ObjectResilience): DicePool`: Returns SRD 5.2.1 object Hit Point `DicePool`.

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
