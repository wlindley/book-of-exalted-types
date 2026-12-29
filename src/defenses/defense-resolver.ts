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

type ContextField<TContext> = undefined extends TContext
  ? { readonly context?: TContext }
  : { readonly context: TContext };

type OptionsArgs<TContext, TOptions> = undefined extends TContext
  ? [options?: TOptions]
  : [options: TOptions];

export type ResolveDamageOptions<TContext = undefined> = ContextField<TContext> & {
  readonly multiplier?: number;
  readonly knockOut?: boolean;
  readonly zeroHpRule?: ZeroHpRule;
  readonly interceptors?: readonly DefenseInterceptor<TContext>[];
};

let createDamageResolution!: <TContext>(
  defended: DefendedDamage, previous: HitPoints, next: HitPoints, damage: number,
  temporaryAbsorbed: number, hitPointsLost: number, overflow: number, effect: HitPointDamageEffect, context: TContext,
) => DamageResolution<TContext>;

export class DamageResolution<TContext = undefined> {
  private constructor(
    readonly defended: DefendedDamage, readonly previous: HitPoints, readonly next: HitPoints, readonly damage: number,
    readonly temporaryAbsorbed: number, readonly hitPointsLost: number, readonly overflow: number,
    readonly effect: HitPointDamageEffect, readonly context: TContext,
  ) { Object.freeze(this); }

  static {
    createDamageResolution = (defended, previous, next, damage, temporaryAbsorbed, hitPointsLost, overflow, effect, context) =>
      new DamageResolution(defended, previous, next, damage, temporaryAbsorbed, hitPointsLost, overflow, effect, context);
  }
}

async function runTransform<TEvent, TInterceptor>(
  initial: TEvent,
  interceptors: readonly TInterceptor[],
  hook: (interceptor: TInterceptor, event: TEvent) => TEvent | void | Promise<TEvent | void>,
  isEvent: (value: unknown) => value is TEvent,
): Promise<TEvent> {
  let current = initial;
  for (const interceptor of interceptors) {
    const next = await hook(interceptor, current);
    if (isEvent(next)) current = next;
  }
  return current;
}

async function runObservers<TEvent, TInterceptor>(
  event: TEvent,
  interceptors: readonly TInterceptor[],
  hook: (interceptor: TInterceptor, event: TEvent) => void | Promise<void>,
): Promise<void> {
  for (const interceptor of interceptors) {
    await hook(interceptor, event);
  }
}

function buildNextHitPoints(previous: HitPoints, current: number, temporary: number): HitPoints {
  return new HitPoints({
    baseMax: previous.baseMax, maxReduction: previous.maxReduction, current, temporary, zeroHpRule: previous.zeroHpRule,
  });
}

function classifyZeroHpEffect(previous: HitPoints, nextCurrent: number, overflow: number, zeroHpRule: ZeroHpRule): HitPointDamageEffect {
  if (previous.current === 0) {
    return overflow >= previous.max ? HitPointDamageEffect.INSTANT_DEATH : HitPointDamageEffect.DAMAGED_AT_ZERO;
  }
  if (nextCurrent > 0) return HitPointDamageEffect.DAMAGED;
  return zeroHpRule === ZeroHpRule.INSTANT_DEATH || overflow >= previous.max
    ? HitPointDamageEffect.INSTANT_DEATH
    : HitPointDamageEffect.DROPPED_TO_ZERO;
}

function buildDamageResolution<TContext>(
  defended: DefendedDamage, previous: HitPoints, amount: number,
  knockOut: boolean, zeroHpRule: ZeroHpRule, context: TContext,
): DamageResolution<TContext> {
  if (amount === 0) {
    return createDamageResolution(defended, previous, previous, 0, 0, 0, 0, HitPointDamageEffect.NONE, context);
  }
  const temporaryAbsorbed = Math.min(previous.temporary, amount);
  const afterTemp = amount - temporaryAbsorbed;
  if (knockOut && previous.current > 0 && afterTemp >= previous.current) {
    return createDamageResolution(
      defended, previous, buildNextHitPoints(previous, 1, previous.temporary - temporaryAbsorbed), amount,
      temporaryAbsorbed, previous.current - 1, 0, HitPointDamageEffect.KNOCKED_OUT, context,
    );
  }
  const hitPointsLost = Math.min(previous.current, afterTemp);
  const overflow = afterTemp - hitPointsLost;
  const nextCurrent = previous.current - hitPointsLost;
  return createDamageResolution(
    defended, previous, buildNextHitPoints(previous, nextCurrent, previous.temporary - temporaryAbsorbed), amount,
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
    ...args: OptionsArgs<TContext, ResolveDamageOptions<TContext>>
  ): Promise<DamageResolution<TContext>> {
    const options = args[0];
    const interceptors = this.#registry.snapshot(options?.interceptors);
    const context = options?.context as TContext;
    const beforeDef = await runTransform(
      createBeforeDefensesEvent(target.hitPoints, target.damageDefenses ?? damageDefenses(), damage, options?.multiplier ?? 1, context),
      interceptors, (i, e) => i.beforeDefenses?.(e), (v): v is BeforeDefensesEvent<TContext> => v instanceof BeforeDefensesEvent,
    );
    const defended = evaluateDefenses(beforeDef.damage, beforeDef.defenses, beforeDef.multiplier);
    const beforeDmg = await runTransform(
      createBeforeDamageEvent(target.hitPoints, defended, defended.total, context),
      interceptors, (i, e) => i.beforeDamage?.(e), (v): v is BeforeDamageEvent<TContext> => v instanceof BeforeDamageEvent,
    );
    const resolution = buildDamageResolution(
      defended, target.hitPoints, beforeDmg.amount,
      options?.knockOut ?? false, options?.zeroHpRule ?? target.hitPoints.zeroHpRule, context,
    );
    await runObservers(createDamageResolvedEvent(resolution, context), interceptors, (i, e) => i.damageResolved?.(e));
    return resolution;
  }
}
