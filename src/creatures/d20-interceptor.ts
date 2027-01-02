import type { Ability } from "../abilities/index.js";
import type { D20Test, D20TestInterceptor } from "../d20-test/index.js";
import { tool, type Tool } from "../equipment/index.js";
import { parseInterceptorArgs } from "../internal/interceptors.js";
import type { SavingThrowContext } from "../saving-throws/index.js";
import type { AbilityCheckContext } from "../skills/index.js";
import { ActiveEffectKind } from "./active-effect-base.js";
import type { ActiveEffects } from "./active-effects.js";
import { flattenActiveEffects } from "./composite-effect.js";
import { D20ModifierScope, type D20ModifierEffect } from "./d20-effect.js";
import type { EffectiveSpeed } from "./speed.js";

export interface ActiveEffectSubject {
  readonly id?: string;
  readonly effects: ActiveEffects;
  readonly effectiveSpeed?: EffectiveSpeed;
}

export interface ActiveEffectAttackContext {
  readonly kind: "attack-roll";
  readonly ability?: Ability;
}

export interface ActiveEffectD20Snapshot {
  readonly test: AbilityCheckContext | SavingThrowContext | ActiveEffectAttackContext;
  readonly actor?: ActiveEffectSubject;
  readonly target?: ActiveEffectSubject;
  readonly tool?: Tool;
  readonly targetCanSeeActor?: boolean;
}

export interface ActiveEffectsInterceptorOptions {
  readonly priority?: number;
}

function testAbility(test: ActiveEffectD20Snapshot["test"]): Ability | undefined {
  return test.kind === "saving-throw" ? (test.saveKind === "ability" ? test.ability : undefined) : test.ability;
}

function hasActiveSpeed(subject: ActiveEffectSubject): boolean {
  const s = subject.effectiveSpeed;
  return s === undefined || [s.walk, s.burrow, s.climb, s.fly, s.swim].some((v) => v !== undefined && v > 0);
}

function matchesFilters(effect: D20ModifierEffect, snapshot: ActiveEffectD20Snapshot, owner: ActiveEffectSubject): boolean {
  const ability = testAbility(snapshot.test);
  if (effect.abilities !== undefined && (ability === undefined || !effect.abilities.includes(ability))) return false;
  if (effect.skills !== undefined && (snapshot.test.kind !== "ability-check" || snapshot.test.skill === undefined || !effect.skills.includes(snapshot.test.skill))) return false;
  if (effect.tools !== undefined && (snapshot.test.kind !== "ability-check" || snapshot.tool === undefined || !effect.tools.includes(tool(snapshot.tool)))) return false;
  if (effect.targetId !== undefined && snapshot.target?.id !== effect.targetId) return false;
  if (effect.excludeActorId !== undefined && snapshot.actor?.id === effect.excludeActorId) return false;
  if (effect.requireTargetCanSee && snapshot.targetCanSeeActor === false) return false;
  if (effect.requireActiveSpeed && !hasActiveSpeed(owner)) return false;
  return true;
}

function applyD20Modifier<TContext>(test: D20Test<TContext>, effect: D20ModifierEffect): D20Test<TContext> {
  let next = test;
  if (effect.advantage) next = next.withAdvantage(effect.source);
  if (effect.disadvantage) next = next.withDisadvantage(effect.source);
  for (const g of effect.bonus.groups) {
    next = g.sign > 0 ? next.plus(g.count, g.die, effect.source) : next.minus(g.count, g.die, effect.source);
  }
  for (const mod of effect.bonus.modifiers) next = next.plus(mod, effect.source);
  return next;
}

function applySubjectEffects<TContext>(
  test: D20Test<TContext>,
  owner: ActiveEffectSubject,
  scope: D20ModifierScope,
  snapshot: ActiveEffectD20Snapshot,
): D20Test<TContext> {
  let next = test;
  for (const entry of flattenActiveEffects(owner.effects.entries)) {
    if (entry.kind === ActiveEffectKind.D20_MODIFIER && entry.scope === scope && matchesFilters(entry, snapshot, owner)) {
      next = applyD20Modifier(next, entry);
    }
  }
  return next;
}

function actorScopeOf(kind: ActiveEffectD20Snapshot["test"]["kind"]): D20ModifierScope {
  switch (kind) {
    case "attack-roll": return D20ModifierScope.ATTACKS_BY;
    case "saving-throw": return D20ModifierScope.SAVES;
    case "ability-check": return D20ModifierScope.ABILITY_CHECKS;
  }
}

function applyActiveEffects<TContext>(test: D20Test<TContext>, snapshot: ActiveEffectD20Snapshot): D20Test<TContext> {
  let next = test;
  if (snapshot.actor !== undefined) next = applySubjectEffects(next, snapshot.actor, actorScopeOf(snapshot.test.kind), snapshot);
  if (snapshot.test.kind === "attack-roll" && snapshot.target !== undefined) {
    next = applySubjectEffects(next, snapshot.target, D20ModifierScope.ATTACKS_AGAINST, snapshot);
  }
  return next;
}

export function activeEffectsD20Interceptor<TContext extends ActiveEffectD20Snapshot>(
  options?: ActiveEffectsInterceptorOptions,
): D20TestInterceptor<TContext>;
export function activeEffectsD20Interceptor<TContext>(
  extract: (context: TContext) => ActiveEffectD20Snapshot | undefined,
  options?: ActiveEffectsInterceptorOptions,
): D20TestInterceptor<TContext>;
export function activeEffectsD20Interceptor<TContext>(
  extractOrOptions?: ((context: TContext) => ActiveEffectD20Snapshot | undefined) | ActiveEffectsInterceptorOptions,
  maybeOptions?: ActiveEffectsInterceptorOptions,
): D20TestInterceptor<TContext> {
  const { extract, priorityField } = parseInterceptorArgs(
    extractOrOptions,
    maybeOptions,
    (context: TContext) => context as unknown as ActiveEffectD20Snapshot,
  );
  return {
    ...priorityField,
    beforeRoll(event) {
      const snapshot = extract(event.test.context);
      if (snapshot === undefined) return;
      return applyActiveEffects(event.test, snapshot);
    },
  };
}
