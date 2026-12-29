import type { DamageResult } from "../damage/index.js";
import { InterceptorRegistry } from "../internal/interceptors.js";
import { damageDefenses, type DamageDefenses } from "./damage-defenses.js";
import { evaluateDefenses, type DefendedDamage } from "./defended-damage.js";
import {
  BeforeDamageEvent,
  BeforeDefensesEvent,
  createBeforeDamageEvent,
  createBeforeDefensesEvent,
  createDamageResolvedEvent,
  type DefenseInterceptor,
} from "./events.js";
import { HitPointDamageEffect, HitPoints, ZeroHpRule } from "./hit-points.js";

export interface DefenseSubject {
  readonly hitPoints: HitPoints;
  readonly damageDefenses?: DamageDefenses;
}

export interface ResolveDamageOptions<TContext = undefined> {
  readonly multiplier?: number;
  readonly adjustment?: number;
  readonly knockOut?: boolean;
  readonly zeroHpRule?: ZeroHpRule;
  readonly context?: TContext;
  readonly interceptors?: readonly DefenseInterceptor<TContext>[];
}

let createDamageResolution!: <TContext>(
  defended: DefendedDamage,
  previous: HitPoints,
  next: HitPoints,
  damage: number,
  temporaryAbsorbed: number,
  hitPointsLost: number,
  overflow: number,
  effect: HitPointDamageEffect,
  context: TContext,
) => DamageResolution<TContext>;

export class DamageResolution<TContext = undefined> {
  private constructor(
    readonly defended: DefendedDamage,
    readonly previous: HitPoints,
    readonly next: HitPoints,
    readonly damage: number,
    readonly temporaryAbsorbed: number,
    readonly hitPointsLost: number,
    readonly overflow: number,
    readonly effect: HitPointDamageEffect,
    readonly context: TContext,
  ) {
    Object.freeze(this);
  }

  static {
    createDamageResolution = (defended, previous, next, damage, temporaryAbsorbed, hitPointsLost, overflow, effect, context) =>
      new DamageResolution(defended, previous, next, damage, temporaryAbsorbed, hitPointsLost, overflow, effect, context);
  }
}

function classifyZeroHpEffect(
  previous: HitPoints,
  nextCurrent: number,
  overflow: number,
  zeroHpRule: ZeroHpRule,
): HitPointDamageEffect {
  if (previous.current === 0) {
    return overflow >= previous.max ? HitPointDamageEffect.INSTANT_DEATH : HitPointDamageEffect.DAMAGED_AT_ZERO;
  }
  if (nextCurrent > 0) return HitPointDamageEffect.DAMAGED;
  if (zeroHpRule === ZeroHpRule.INSTANT_DEATH || overflow >= previous.max) return HitPointDamageEffect.INSTANT_DEATH;
  return HitPointDamageEffect.DROPPED_TO_ZERO;
}

async function runBeforeDefenses<TContext>(
  initial: BeforeDefensesEvent<TContext>,
  interceptors: readonly DefenseInterceptor<TContext>[],
): Promise<BeforeDefensesEvent<TContext>> {
  let current = initial;
  for (const interceptor of interceptors) {
    if (interceptor.beforeDefenses === undefined) continue;
    const next = await interceptor.beforeDefenses(current);
    if (next instanceof BeforeDefensesEvent) current = next;
  }
  return current;
}

async function runBeforeDamage<TContext>(
  initial: BeforeDamageEvent<TContext>,
  interceptors: readonly DefenseInterceptor<TContext>[],
): Promise<BeforeDamageEvent<TContext>> {
  let current = initial;
  for (const interceptor of interceptors) {
    if (interceptor.beforeDamage === undefined) continue;
    const next = await interceptor.beforeDamage(current);
    if (next instanceof BeforeDamageEvent) current = next;
  }
  return current;
}

function buildNextHitPoints(previous: HitPoints, current: number, temporary: number): HitPoints {
  return new HitPoints({
    baseMax: previous.baseMax,
    maxReduction: previous.maxReduction,
    current,
    temporary,
    zeroHpRule: previous.zeroHpRule,
  });
}

function buildDamageResolution<TContext>(
  defended: DefendedDamage,
  previous: HitPoints,
  amount: number,
  knockOut: boolean,
  zeroHpRule: ZeroHpRule,
  context: TContext,
): DamageResolution<TContext> {
  if (amount === 0) {
    return createDamageResolution(defended, previous, previous, 0, 0, 0, 0, HitPointDamageEffect.NONE, context);
  }
  const temporaryAbsorbed = Math.min(previous.temporary, amount);
  const afterTemp = amount - temporaryAbsorbed;
  const nextTemp = previous.temporary - temporaryAbsorbed;
  if (knockOut && previous.current > 0 && afterTemp >= previous.current) {
    return createDamageResolution(
      defended, previous, buildNextHitPoints(previous, 1, nextTemp), amount,
      temporaryAbsorbed, previous.current - 1, 0, HitPointDamageEffect.KNOCKED_OUT, context,
    );
  }
  const hitPointsLost = Math.min(previous.current, afterTemp);
  const overflow = afterTemp - hitPointsLost;
  const nextCurrent = previous.current - hitPointsLost;
  return createDamageResolution(
    defended, previous, buildNextHitPoints(previous, nextCurrent, nextTemp), amount,
    temporaryAbsorbed, hitPointsLost, overflow, classifyZeroHpEffect(previous, nextCurrent, overflow, zeroHpRule), context,
  );
}

export class DefenseResolver<TContext = undefined> {
  readonly #registry = new InterceptorRegistry<DefenseInterceptor<TContext>>();

  register(interceptor: DefenseInterceptor<TContext>): () => void {
    return this.#registry.register(interceptor);
  }

  async resolveDamage(
    target: DefenseSubject,
    damage: DamageResult,
    options?: ResolveDamageOptions<TContext>,
  ): Promise<DamageResolution<TContext>> {
    const interceptors = this.#registry.snapshot(options?.interceptors);
    const context = options?.context as TContext;
    const beforeDef = await runBeforeDefenses(
      createBeforeDefensesEvent(
        target.hitPoints, target.damageDefenses ?? damageDefenses(), damage,
        options?.multiplier ?? 1, options?.adjustment ?? 0, context,
      ),
      interceptors,
    );
    const defended = evaluateDefenses(beforeDef.damage, beforeDef.defenses, beforeDef.multiplier, beforeDef.adjustment);
    const beforeDmg = await runBeforeDamage(createBeforeDamageEvent(target.hitPoints, defended, defended.total, context), interceptors);
    const resolution = buildDamageResolution(
      defended, target.hitPoints, beforeDmg.amount, options?.knockOut ?? false,
      options?.zeroHpRule ?? target.hitPoints.zeroHpRule, context,
    );
    const resolvedEvent = createDamageResolvedEvent(resolution, context);
    for (const interceptor of interceptors) {
      if (interceptor.damageResolved !== undefined) await interceptor.damageResolved(resolvedEvent);
    }
    return resolution;
  }
}
