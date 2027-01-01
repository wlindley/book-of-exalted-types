# `book-of-exalted-types/conditions`

Immutable, serializable D&D 5e (SRD 5.2.1) conditions.

## Imports

```ts
import {
  Condition,
  STANDARD_CONDITIONS,
  condition,
  isStandardCondition,
  INDEFINITE_DURATION,
  IndefiniteDuration,
  TimeDuration,
  TurnDuration,
  RestDuration,
  ConcentrationDuration,
  Conditions,
  MAX_EXHAUSTION,
  conditions,
  conditionD20Interceptor,
  abilityCheckWithConditions,
  passiveScoreWithConditions,
  conditionDefenseInterceptor,
  BeforeConditionChangeEvent,
  ConditionResolvedEvent,
  ConditionResolver,
  ConditionTransition,
  applyCondition,
  removeCondition,
  increaseExhaustionBy,
  reduceExhaustionBy,
  advanceTime,
  advanceTurn,
  finishRest,
  endConcentration,
  type StandardCondition,
  type CustomCondition,
  type NonExhaustionCondition,
  type TurnPhase,
  type RestType,
  type RestExpiry,
  type ConcentrationDurationOptions,
  type ConditionDuration,
  type ConditionDurationInput,
  type SerializedConditionDuration,
  type TimeDurationSpec,
  type ConditionRemovalFilter,
  type ConditionEntryOptions,
  type ConditionEntryInit,
  type ConditionEntry,
  type ConditionImmunityEntry,
  type ConditionSubject,
  type ConditionsInit,
  type ConditionAttackContext,
  type ConditionD20Snapshot,
  type ConditionInterceptorOptions,
  type ConditionAbilityCheckSnapshot,
  type ConditionDefenseContext,
  type ApplyConditionChange,
  type RemoveConditionChange,
  type IncreaseExhaustionChange,
  type ReduceExhaustionChange,
  type AdvanceTimeChange,
  type AdvanceTurnChange,
  type FinishRestChange,
  type EndConcentrationChange,
  type ConditionChange,
  type ConditionChangeKind,
  type ConditionChangeOf,
  type ConditionInterceptor,
  type ResolveConditionOptions,
} from "book-of-exalted-types/conditions";
```

## Public Interface

### `Condition`, `STANDARD_CONDITIONS`, & `condition()`
Branded string union covering all 15 SRD 5.2.1 standard conditions plus custom conditions.

- `Condition`: Frozen constants `BLINDED`, `CHARMED`, `DEAFENED`, `EXHAUSTION`, `FRIGHTENED`, `GRAPPLED`, `INCAPACITATED`, `INVISIBLE`, `PARALYZED`, `PETRIFIED`, `POISONED`, `PRONE`, `RESTRAINED`, `STUNNED`, and `UNCONSCIOUS`. Also exported as the `Condition` union type (`StandardCondition | CustomCondition`).
- `STANDARD_CONDITIONS`: Frozen tuple of all 15 `StandardCondition` literals.
- `NonExhaustionCondition`: `Exclude<Condition, typeof Condition.EXHAUSTION>` preventing `Condition.EXHAUSTION` from being stored as a regular condition entry at compile time.
- `condition(name: string): Condition`: Trims, lowercases, and collapses internal whitespace to a single space in `name`. Throws `RangeError` if empty after trimming.
- `isStandardCondition(value: Condition): value is StandardCondition`: Type guard checking whether `value` is one of the 15 SRD 5.2.1 conditions.

### `ConditionDuration` & Built-In Duration Classes
Polymorphic, JSON-serializable condition durations.

- `INDEFINITE_DURATION` / `new IndefiniteDuration()`: Shared frozen singleton (`kind: "indefinite"`) used whenever `duration` is omitted on a condition entry.
- `new TimeDuration(duration: TimeDurationSpec | number)` / `TimeDuration.from(spec: TimeDurationSpec)`: Frozen time-based duration (`kind: "time"`, `remainingSeconds >= 1`), normalizing `TimeDurationSpec` (`{ rounds?, seconds?, minutes?, hours?, days? }`, 1 round = 6s, 1 min = 60s, 1 hr = 3600s, 1 day = 86400s).
- `new TurnDuration(actorId: string, phase: TurnPhase, turnsRemaining?: number)`: Frozen turn-boundary duration (`kind: "until-turn"`, `TurnPhase = "start" | "end"`, `turnsRemaining` defaulting to `1`).
- `new RestDuration(rest: RestExpiry)`: Frozen rest-expiry duration (`kind: "rest"`, `RestExpiry = "short" | "long" | "any"`).
- `new ConcentrationDuration(casterId: string, options?: ConcentrationDurationOptions)`: Frozen concentration duration (`kind: "concentration"`, optional `effectId` and optional `duration: TimeDurationSpec | number` time cap stored as `remainingSeconds` and ticked by `advanceTime`).
- `ConditionDurationInput`: Accepts a `ConditionDuration` instance, a `SerializedConditionDuration` JSON object, or a `TimeDurationSpec` shorthand (such as `{ minutes: 1 }`).

### `Conditions`, `MAX_EXHAUSTION`, `ConditionSubject`, & `conditions()`
Immutable, JSON-serializable condition, immunity, and Exhaustion state for a creature.

- `MAX_EXHAUSTION`: `6` (lethal Exhaustion threshold in SRD 5.2.1).
- `ConditionSubject`: Narrow structural interface `{ readonly conditions: Conditions; readonly id?: string }` implemented by higher-level entities (such as `Creature`).
- `conditions()`: Returns the shared empty frozen `Conditions` instance.
- `new Conditions(init: ConditionsInit)`: Constructs a deeply frozen `Conditions` instance (`entries?: readonly ConditionEntryInit[]`, `immunities?: readonly ConditionImmunityEntry[]`, `exhaustion` in `0..6`), deduplicating entries (including duration equality), validating and trimming non-empty `originId`, and enforcing SRD 5.2.1's `Unconscious` → `Prone` invariant (ensuring indefinite `Prone` is present whenever `Unconscious` is active and not immune to `Prone`).
- `state.entries: readonly ConditionEntry[]`: Frozen list of `{ condition, duration, source?, originId? }` entries.
- `state.immunities: readonly ConditionImmunityEntry[]`: Frozen list of `{ condition, source? }` immunity entries.
- `state.exhaustion: number`: Current Exhaustion level (`0..6`).
- `state.effectiveConditions: readonly Condition[]`: Derived frozen list of active, non-suppressed conditions including implied `Incapacitated` and `Exhaustion`.
- `state.exhaustionPenalty: number`: Derived D20 Test penalty (`-2 * exhaustion`, or `0` when inactive/immune).
- `state.speedReduction: number`: Derived Speed reduction in feet (`5 * exhaustion`, or `0` when inactive/immune).
- `state.isSpeedZero: boolean`: Derived `true` when `Grappled`, `Paralyzed`, `Petrified`, `Restrained`, or `Unconscious` is active (`Stunned` does not set Speed to 0).
- `state.isDeadFromExhaustion: boolean`: Derived `true` when Exhaustion is active and at `MAX_EXHAUSTION` (`6`).
- `state.autoCriticalWithin5Ft: boolean`: Derived `true` when `Paralyzed` or `Unconscious` is active.
- `state.effectiveSpeed(baseSpeed: number): number`: Returns `0` if `isSpeedZero`, else `Math.max(0, baseSpeed - speedReduction)`.
- `state.isImmuneTo(target: Condition): boolean`: Returns `true` for explicit immunities and dynamically for `Condition.POISONED` while `Condition.PETRIFIED` is active.
- `state.has(target: Condition): boolean`: Returns `true` when `target` is active (including implied `Incapacitated` and `Exhaustion`) and not suppressed by immunity.
- `state.originsOf(target: Condition): readonly string[]`: Returns frozen, deduplicated, case-sensitive `originId`s of active non-suppressed entries for `target` (returns `[]` when immune or for `Exhaustion`).
- `state.withCondition(target: NonExhaustionCondition, sourceOrOptions?: string | ConditionEntryOptions): Conditions`: Appends a condition entry with a source string shorthand or `{ source?, originId?, duration? }` options (no-op returning the same frozen instance if immune or an identical entry already exists).
- `state.withoutCondition(target: NonExhaustionCondition, sourceOrFilter?: string | ConditionRemovalFilter): Conditions`: Removes entries matching `target` (and optional source string or `{ source?, originId? }` filters, eagerly trimming and validating non-empty `originId`), keeping `Prone` intact while `Unconscious` (unless immune to `Prone`).
- `state.withImmunity(target: Condition | readonly Condition[], source?: string): Conditions`: Adds immunity to one or more conditions without stripping existing entries.
- `state.withoutImmunity(target: Condition | readonly Condition[], source?: string): Conditions`: Removes matching immunities (automatically applying `Prone` if `Prone` immunity ends while `Unconscious`).
- `state.withExhaustion(level: number): Conditions`: Sets absolute Exhaustion level (`0..6`; no-op if unchanged or increasing while immune to `Exhaustion`).
- `state.increaseExhaustionBy(levels: number): Conditions`: Increases Exhaustion by `levels` (clamped at `6`; no-op if `0`, at cap, or immune).
- `state.reduceExhaustionBy(levels: number): Conditions`: Reduces Exhaustion by `levels` (clamped at `0`; no-op if `0` or already `0`).
- `state.advanceTime(spec: TimeDurationSpec): Conditions`: Advances elapsed time across all entries (including suppressed and capped concentration entries), expiring those that reach `0` remaining seconds and returning the same frozen instance when unchanged.
- `state.advanceTurn(actorId: string, phase: TurnPhase): Conditions`: Advances matching `TurnDuration` entries for `actorId` and `phase`, expiring those that reach `0` turns remaining.
- `state.finishRest(rest: RestType): Conditions`: Expires matching `RestDuration` entries (`"any"` or matching `rest`) and reduces Exhaustion by `1` when `rest === "long"`.
- `state.endConcentration(casterId: string, effectId?: string): Conditions`: Expires matching `ConcentrationDuration` entries for `casterId` (and optional `effectId`).

### `conditionD20Interceptor()`
Factory returning a `D20TestInterceptor<TContext>` (from `book-of-exalted-types/d20-test`) applying SRD 5.2.1 condition rules to ability checks, saving throws, attack rolls, and Exhaustion.

- `ConditionAttackContext`: `{ readonly kind: "attack-roll" }` structural context for attack rolls.
- `ConditionInterceptorOptions`: `{ readonly priority?: number }`.
- `conditionD20Interceptor(options?)` / `conditionD20Interceptor(extract, options?)`: `extract` is optional when `TContext` satisfies `ConditionD20Snapshot` (`{ test, actor?, target?, within5Ft?, actorCanSeeTarget?, targetCanSeeActor?, visibleOriginIds? }`, where `test` is `AbilityCheckContext` from `book-of-exalted-types/skills`, `SavingThrowContext` from `book-of-exalted-types/saving-throws`, or `ConditionAttackContext`).
- Applies Exhaustion (`-2 * level` to all D20 Tests including Death Saves), `Blinded`/`Deafened` sight/hearing auto-fail (guarded by `event.canShortCircuit`), `Poisoned`/`Frightened` (`visibleOriginIds` matched against `originId`) check Disadvantage, `Incapacitated`/`Invisible` Initiative Disadvantage/Advantage, `Charmed` charmer social check Advantage, `Paralyzed`/`Petrified`/`Stunned`/`Unconscious` STR/DEX save auto-fail (never Death Saves), and `Restrained` DEX save Disadvantage.
- Applies attack-roll Advantage/Disadvantage for `Blinded` and `Invisible` (respecting `actorCanSeeTarget` / `targetCanSeeActor` Blindsight overrides), `Poisoned`, `Frightened`, `Grappled` (against non-grappler targets when `target.id` and `originId` are present), `Prone` (`within5Ft`), `Restrained`, `Paralyzed`, `Petrified`, `Stunned`, and `Unconscious`.

### `abilityCheckWithConditions()` & `passiveScoreWithConditions()`
Condition-aware ability check selection and passive score computation composing on top of `AbilityCheckSubject`, `AbilityCheck`, `AnySkillCheck`, and `AbilityCheckContext` (from `book-of-exalted-types/skills`) and returning `D20Test` (from `book-of-exalted-types/d20-test`).

- `ConditionAbilityCheckSnapshot`: `{ readonly actor?: ConditionSubject; readonly target?: ConditionSubject; readonly visibleOriginIds?: readonly string[] }`.
- `abilityCheckWithConditions(subject, check, snapshot)`: Applies runtime conditions (`Exhaustion`, Adv/Disadv, and `forcedOutcome` on auto-fail), and for `AnySkillCheck` skips auto-failed candidates in favor of viable candidates ranked by post-condition expected value.
- `passiveScoreWithConditions(subject, check, snapshot): number | undefined`: Computes passive score after applying conditions (`±5` for net Adv/Disadv, `-2 * level` for Exhaustion, respecting d20 floors), returning `undefined` when all candidates auto-fail (`Blinded` sight / `Deafened` hearing).

### `conditionDefenseInterceptor()`
Factory returning a `DefenseInterceptor<TContext>` (from `book-of-exalted-types/defenses`) applying `Petrified`'s Resistance to all damage (`ALL_DAMAGE` from `book-of-exalted-types/defenses`).

- `conditionDefenseInterceptor(options?)` / `conditionDefenseInterceptor(extract, options?)`: `extract` is optional when `TContext` satisfies `ConditionDefenseContext` (`{ readonly conditions?: Conditions }`). Adds `ALL_DAMAGE` Resistance in `beforeDefenses` when `Condition.PETRIFIED` is active.

### `ConditionResolver<TContext>`, Commands, & Lifecycle Events
Async priority-ordered resolution pipeline for condition state changes returning frozen `{ previous, next, ... }` transition records.

- **Commands**: `applyCondition(condition, sourceOrOptions?)` (`ApplyConditionChange`), `removeCondition(condition, sourceOrFilter?)` (`RemoveConditionChange`), `increaseExhaustionBy(levels)` (`IncreaseExhaustionChange`), `reduceExhaustionBy(levels)` (`ReduceExhaustionChange`), `advanceTime(spec)` (`AdvanceTimeChange`), `advanceTurn(actorId, phase)` (`AdvanceTurnChange`), `finishRest(rest)` (`FinishRestChange`), and `endConcentration(casterId, effectId?)` (`EndConcentrationChange`) produce serializable `ConditionChange` objects (`ConditionChangeKind`, `ConditionChangeOf<K>`).
- `new ConditionResolver<TContext>()`: Creates a resolver instance.
- `resolver.register(interceptor)` / `resolver.register(kind, interceptor)`: Registers a catch-all or change-kind-scoped `ConditionInterceptor<TContext>` (`{ priority?, beforeChange?, resolved? }`), returning an idempotent unsubscribe callback.
- `await resolver.resolve(subject, change, options?: ResolveConditionOptions<TContext>)`: Runs `beforeChange` (`BeforeConditionChangeEvent` with `previous`, `proposed`, `change`, `prevented`, `preventedReason?`, `context`, `prevent(reason?)`, `retain(entry)`, `withExhaustion(level)`) → builds frozen `ConditionTransition` (`previous`, `next`, `change`, `added`, `removed`, `exhaustionDelta`, `prevented`, `preventedReason?`, `context`) → runs `resolved` (`ConditionResolvedEvent` with `outcome` and `context`) observers.

## Examples

```ts
import { Ability, AbilityScores, ProficiencyBonus } from "book-of-exalted-types/abilities";
import { D20TestResolver, d20Test } from "book-of-exalted-types/d20-test";
import { D6, dice } from "book-of-exalted-types/dice";
import { DamageType, damage } from "book-of-exalted-types/damage";
import { DefenseResolver, hitPoints } from "book-of-exalted-types/defenses";
import {
  AbilityCheckProfile,
  AbilityCheckTag,
  Skill,
  anySkillCheck,
  skillCheck,
  skills,
} from "book-of-exalted-types/skills";
import {
  Condition,
  ConditionResolver,
  Conditions,
  ConcentrationDuration,
  RestDuration,
  TurnDuration,
  type ConditionD20Snapshot,
  type ConditionDefenseContext,
  abilityCheckWithConditions,
  applyCondition,
  conditionD20Interceptor,
  conditionDefenseInterceptor,
  conditions,
  finishRest,
  passiveScoreWithConditions,
} from "book-of-exalted-types/conditions";

let hero = conditions()
  .withCondition(Condition.FRIGHTENED, {
    source: "Fear",
    originId: "dragon-1",
    duration: new ConcentrationDuration("dragon-1", { duration: { minutes: 1 } }),
  })
  .withCondition(Condition.STUNNED, {
    source: "Stunning Strike",
    duration: new TurnDuration("monk-1", "end"),
  })
  .withCondition(Condition.POISONED, { source: "Dart", duration: { minutes: 1 } })
  .withCondition(Condition.BLINDED, { source: "Curse", duration: new RestDuration("any") })
  .increaseExhaustionBy(2);

hero.originsOf(Condition.FRIGHTENED); // ["dragon-1"]
hero = hero.advanceTime({ rounds: 1 }); // Poisoned 54s, Fear 54s
hero = hero.advanceTurn("monk-1", "end"); // Stunned expires
hero = hero.endConcentration("dragon-1"); // Fear expires
hero = hero.finishRest("long"); // Blinded expires, Exhaustion 2 -> 1

const restored = new Conditions(JSON.parse(JSON.stringify(hero)));

const conditionResolver = new ConditionResolver<{ readonly actorId: string }>();
conditionResolver.register("finish-rest", {
  beforeChange(event) {
    const cursed = event.previous.entries.find((e) => e.source === "Curse");
    if (cursed !== undefined) return event.retain(cursed);
  },
});
const applied = await conditionResolver.resolve(
  { id: "pc-1", conditions: restored },
  applyCondition(Condition.BLINDED, { source: "Curse", duration: new RestDuration("any") }),
  { context: { actorId: "pc-1" } },
);
await conditionResolver.resolve({ id: "pc-1", conditions: applied.next }, finishRest("long"), {
  context: { actorId: "pc-1" },
});

const d20Resolver = new D20TestResolver<ConditionD20Snapshot>();
d20Resolver.register(conditionD20Interceptor());
await d20Resolver.resolveAgainst(
  d20Test<ConditionD20Snapshot>({
    test: { kind: "attack-roll" },
    actor: { id: "fighter-1", conditions: conditions().withCondition(Condition.GRAPPLED, { originId: "ogre-1" }) },
    target: { id: "goblin-1", conditions: conditions().withCondition(Condition.PRONE) },
    within5Ft: true,
  }).plus(7, "Longsword"),
  15,
);

const profile = new AbilityCheckProfile({
  abilities: new AbilityScores({
    [Ability.STR]: 10, [Ability.DEX]: 14, [Ability.CON]: 12,
    [Ability.INT]: 12, [Ability.WIS]: 16, [Ability.CHA]: 10,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(5),
  skills: skills().withProficiency([Skill.PERCEPTION, Skill.INVESTIGATION]),
});
const blind = conditions().withCondition(Condition.BLINDED);
passiveScoreWithConditions(profile, skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT), {
  actor: { conditions: blind },
}); // undefined
abilityCheckWithConditions(
  profile,
  anySkillCheck([skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT), skillCheck(Skill.INVESTIGATION)]),
  { actor: { conditions: blind } },
); // selects Skill.INVESTIGATION

const statue = conditions().withCondition(Condition.PETRIFIED, { source: "Medusa" });
const defenseResolver = new DefenseResolver<ConditionDefenseContext>();
defenseResolver.register(conditionDefenseInterceptor());
await defenseResolver.resolveDamage(
  { hitPoints: hitPoints(40) },
  damage(dice(4, D6), DamageType.FIRE).roll(),
  { context: { conditions: statue } },
);
```
