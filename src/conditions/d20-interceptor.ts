import { Ability } from "../abilities/index.js";
import type { D20Test, D20TestInterceptor } from "../d20-test/index.js";
import type { SavingThrowContext } from "../saving-throws/index.js";
import { AbilityCheckTag, type AbilityCheckContext } from "../skills/index.js";
import { Condition } from "./condition.js";
import type { Conditions } from "./conditions.js";

export interface ConditionAttackContext {
  readonly kind: "attack-roll";
}

export interface ConditionParticipant {
  readonly conditions: Conditions;
  readonly id?: string;
}

export interface ConditionD20Snapshot {
  readonly test: AbilityCheckContext | SavingThrowContext | ConditionAttackContext;
  readonly actor?: ConditionParticipant;
  readonly target?: ConditionParticipant;
  readonly within5Ft?: boolean;
  readonly actorCanSeeTarget?: boolean;
  readonly targetCanSeeActor?: boolean;
  readonly visibleOriginIds?: readonly string[];
}

export interface ConditionInterceptorOptions {
  readonly priority?: number;
}

export interface AppliedD20Conditions<TContext> {
  readonly test: D20Test<TContext>;
  readonly autoFailSource?: string;
}

const AUTO_FAIL_SAVE_CONDITIONS: readonly (readonly [Condition, string])[] = Object.freeze([
  [Condition.PARALYZED, "Paralyzed"],
  [Condition.PETRIFIED, "Petrified"],
  [Condition.STUNNED, "Stunned"],
  [Condition.UNCONSCIOUS, "Unconscious"],
]);

function hasVisibleOrigin(
  state: Conditions,
  target: Condition,
  visibleOriginIds?: readonly string[],
): boolean {
  if (!state.has(target) || visibleOriginIds === undefined || visibleOriginIds.length === 0) {
    return false;
  }
  const visible = new Set(visibleOriginIds);
  return state.entries.some((entry) => entry.condition === target && entry.originId !== undefined && visible.has(entry.originId));
}

function isCharmedBy(target: Conditions, actorId?: string): boolean {
  return (
    actorId !== undefined &&
    target.has(Condition.CHARMED) &&
    target.entries.some((entry) => entry.condition === Condition.CHARMED && entry.originId === actorId)
  );
}

function autoFailReason(snapshot: ConditionD20Snapshot): string | undefined {
  const actor = snapshot.actor?.conditions;
  if (actor === undefined) return undefined;
  if (snapshot.test.kind === "ability-check") {
    if (actor.has(Condition.BLINDED) && snapshot.test.tags.includes(AbilityCheckTag.SIGHT)) return "Blinded";
    if (actor.has(Condition.DEAFENED) && snapshot.test.tags.includes(AbilityCheckTag.HEARING)) return "Deafened";
    return undefined;
  }
  if (
    snapshot.test.kind === "saving-throw" &&
    snapshot.test.saveKind === "ability" &&
    (snapshot.test.ability === Ability.STR || snapshot.test.ability === Ability.DEX)
  ) {
    for (const [cond, label] of AUTO_FAIL_SAVE_CONDITIONS) {
      if (actor.has(cond)) return label;
    }
  }
  return undefined;
}

function applyAbilityCheckConditions<TContext>(
  test: D20Test<TContext>,
  check: AbilityCheckContext,
  snapshot: ConditionD20Snapshot,
): D20Test<TContext> {
  let next = test;
  const actor = snapshot.actor?.conditions;
  if (actor !== undefined) {
    if (actor.has(Condition.POISONED)) next = next.withDisadvantage("Poisoned");
    if (hasVisibleOrigin(actor, Condition.FRIGHTENED, snapshot.visibleOriginIds)) {
      next = next.withDisadvantage("Frightened");
    }
    if (check.tags.includes(AbilityCheckTag.INITIATIVE)) {
      if (actor.has(Condition.INCAPACITATED)) next = next.withDisadvantage("Incapacitated");
      if (actor.has(Condition.INVISIBLE)) next = next.withAdvantage("Invisible");
    }
  }
  const target = snapshot.target?.conditions;
  if (target !== undefined && check.tags.includes(AbilityCheckTag.SOCIAL) && isCharmedBy(target, snapshot.actor?.id)) {
    next = next.withAdvantage("Charmed");
  }
  return next;
}

function applySavingThrowConditions<TContext>(
  test: D20Test<TContext>,
  save: SavingThrowContext,
  snapshot: ConditionD20Snapshot,
): D20Test<TContext> {
  const actor = snapshot.actor?.conditions;
  if (actor !== undefined && save.saveKind === "ability" && save.ability === Ability.DEX && actor.has(Condition.RESTRAINED)) {
    return test.withDisadvantage("Restrained");
  }
  return test;
}

const ATTACK_ADVANTAGE_TARGET_CONDITIONS: readonly (readonly [Condition, string])[] = Object.freeze([
  [Condition.PARALYZED, "Paralyzed"],
  [Condition.PETRIFIED, "Petrified"],
  [Condition.RESTRAINED, "Restrained"],
  [Condition.STUNNED, "Stunned"],
  [Condition.UNCONSCIOUS, "Unconscious"],
]);

function isGrappledByNonTarget(actor: Conditions, targetId?: string): boolean {
  return (
    targetId !== undefined &&
    actor.has(Condition.GRAPPLED) &&
    actor.entries.some(
      (entry) => entry.condition === Condition.GRAPPLED && entry.originId !== undefined && entry.originId !== targetId,
    )
  );
}

function applyActorAttackConditions<TContext>(
  test: D20Test<TContext>,
  actor: Conditions,
  snapshot: ConditionD20Snapshot,
): D20Test<TContext> {
  let next = test;
  if (actor.has(Condition.BLINDED) && snapshot.actorCanSeeTarget !== true) next = next.withDisadvantage("Blinded");
  if (actor.has(Condition.INVISIBLE) && snapshot.targetCanSeeActor !== true) next = next.withAdvantage("Invisible");
  if (actor.has(Condition.POISONED)) next = next.withDisadvantage("Poisoned");
  if (hasVisibleOrigin(actor, Condition.FRIGHTENED, snapshot.visibleOriginIds)) next = next.withDisadvantage("Frightened");
  if (actor.has(Condition.PRONE)) next = next.withDisadvantage("Prone");
  if (actor.has(Condition.RESTRAINED)) next = next.withDisadvantage("Restrained");
  if (isGrappledByNonTarget(actor, snapshot.target?.id)) next = next.withDisadvantage("Grappled");
  return next;
}

function applyTargetAttackConditions<TContext>(
  test: D20Test<TContext>,
  target: Conditions,
  snapshot: ConditionD20Snapshot,
): D20Test<TContext> {
  let next = test;
  if (target.has(Condition.BLINDED) && snapshot.targetCanSeeActor !== true) next = next.withAdvantage("Blinded");
  if (target.has(Condition.INVISIBLE) && snapshot.actorCanSeeTarget !== true) next = next.withDisadvantage("Invisible");
  for (const [cond, label] of ATTACK_ADVANTAGE_TARGET_CONDITIONS) {
    if (target.has(cond)) next = next.withAdvantage(label);
  }
  if (target.has(Condition.PRONE) && snapshot.within5Ft !== undefined) {
    next = snapshot.within5Ft ? next.withAdvantage("Prone") : next.withDisadvantage("Prone");
  }
  return next;
}

export function applyConditionsToD20Test<TContext>(
  test: D20Test<TContext>,
  snapshot: ConditionD20Snapshot,
): AppliedD20Conditions<TContext> {
  const autoFailSource = autoFailReason(snapshot);
  let next = test;
  const actor = snapshot.actor?.conditions;
  if (actor !== undefined && actor.exhaustionPenalty < 0) {
    next = next.plus(actor.exhaustionPenalty, "Exhaustion");
  }
  if (snapshot.test.kind === "ability-check") {
    next = applyAbilityCheckConditions(next, snapshot.test, snapshot);
  } else if (snapshot.test.kind === "saving-throw") {
    next = applySavingThrowConditions(next, snapshot.test, snapshot);
  } else {
    if (actor !== undefined) next = applyActorAttackConditions(next, actor, snapshot);
    if (snapshot.target?.conditions !== undefined) {
      next = applyTargetAttackConditions(next, snapshot.target.conditions, snapshot);
    }
  }
  return autoFailSource !== undefined ? { test: next, autoFailSource } : { test: next };
}

export function conditionD20Interceptor<TContext extends ConditionD20Snapshot>(
  options?: ConditionInterceptorOptions,
): D20TestInterceptor<TContext>;
export function conditionD20Interceptor<TContext>(
  extract: (context: TContext) => ConditionD20Snapshot | undefined,
  options?: ConditionInterceptorOptions,
): D20TestInterceptor<TContext>;
export function conditionD20Interceptor<TContext>(
  extractOrOptions?: ((context: TContext) => ConditionD20Snapshot | undefined) | ConditionInterceptorOptions,
  maybeOptions?: ConditionInterceptorOptions,
): D20TestInterceptor<TContext> {
  const extract =
    typeof extractOrOptions === "function"
      ? extractOrOptions
      : (context: TContext) => context as unknown as ConditionD20Snapshot;
  const options = typeof extractOrOptions === "function" ? maybeOptions : extractOrOptions;
  const interceptor: D20TestInterceptor<TContext> = {
    ...(options?.priority !== undefined ? { priority: options.priority } : {}),
    beforeRoll(event) {
      const snapshot = extract(event.test.context);
      if (snapshot === undefined) return;
      const applied = applyConditionsToD20Test(event.test, snapshot);
      if (applied.autoFailSource !== undefined && event.canShortCircuit) {
        return event.fail(applied.autoFailSource);
      }
      return applied.test;
    },
  };
  return interceptor;
}
