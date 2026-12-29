import type { DamageResult } from "../damage/index.js";
import { InterceptorRegistry } from "../internal/interceptors.js";
import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import { damageDefenses, type DamageDefenses } from "./damage-defenses.js";
import { evaluateDefenses, type DefendedDamage } from "./defended-damage.js";
import {
  BeforeDamageEvent,
  BeforeDefensesEvent,
  BeforeHealEvent,
  BeforeTemporaryHpEvent,
  ZeroHpDecision,
  createBeforeDamageEvent,
  createBeforeDefensesEvent,
  createBeforeHealEvent,
  createBeforeTemporaryHpEvent,
  createBeforeZeroHpEvent,
  createDamageResolvedEvent,
  createHealResolvedEvent,
  createTemporaryHpResolvedEvent,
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

async function runBeforeZeroHp<TContext>(
  previous: HitPoints, amount: number, overflow: number, zeroHpRule: ZeroHpRule, context: TContext,
  interceptors: readonly DefenseInterceptor<TContext>[],
): Promise<ZeroHpDecision | undefined> {
  const event = createBeforeZeroHpEvent(previous, amount, overflow, overflow >= previous.max, zeroHpRule, context);
  for (const interceptor of interceptors) {
    const decision = await interceptor.beforeZeroHp?.(event);
    if (decision instanceof ZeroHpDecision) return decision;
  }
  return undefined;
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

function buildZeroHpOverrideResolution<TContext>(
  defended: DefendedDamage, previous: HitPoints, amount: number, temporaryAbsorbed: number,
  decision: ZeroHpDecision | undefined, knockOut: boolean, context: TContext,
): DamageResolution<TContext> | undefined {
  const nextTemp = previous.temporary - temporaryAbsorbed;
  if (knockOut || decision?.kind === "knock-out") {
    return createDamageResolution(
      defended, previous, buildNextHitPoints(previous, 1, nextTemp), amount,
      temporaryAbsorbed, previous.current - 1, 0, HitPointDamageEffect.KNOCKED_OUT, context,
    );
  }
  if (decision?.kind === "leave-at") {
    return createDamageResolution(
      defended, previous, buildNextHitPoints(previous, decision.hitPoints, nextTemp), amount,
      temporaryAbsorbed, Math.max(0, previous.current - decision.hitPoints), 0, HitPointDamageEffect.DAMAGED, context,
    );
  }
  return undefined;
}

function buildDamageResolution<TContext>(
  defended: DefendedDamage, previous: HitPoints, amount: number,
  decision: ZeroHpDecision | undefined, knockOut: boolean, zeroHpRule: ZeroHpRule, context: TContext,
): DamageResolution<TContext> {
  if (amount === 0) {
    return createDamageResolution(defended, previous, previous, 0, 0, 0, 0, HitPointDamageEffect.NONE, context);
  }
  const temporaryAbsorbed = Math.min(previous.temporary, amount);
  const afterTemp = amount - temporaryAbsorbed;
  if (previous.current > 0 && afterTemp >= previous.current) {
    const overridden = buildZeroHpOverrideResolution(defended, previous, amount, temporaryAbsorbed, decision, knockOut, context);
    if (overridden !== undefined) return overridden;
  }
  const hitPointsLost = Math.min(previous.current, afterTemp);
  const overflow = afterTemp - hitPointsLost;
  const nextCurrent = previous.current - hitPointsLost;
  return createDamageResolution(
    defended, previous, buildNextHitPoints(previous, nextCurrent, previous.temporary - temporaryAbsorbed), amount,
    temporaryAbsorbed, hitPointsLost, overflow, classifyZeroHpEffect(previous, nextCurrent, overflow, zeroHpRule), context,
  );
}

export type ResolveHealOptions<TContext = undefined> = ContextField<TContext> & {
  readonly interceptors?: readonly DefenseInterceptor<TContext>[];
};

export interface ResolveTemporaryHpOptions<TContext = undefined> extends ResolveHealOptions<TContext> {
  readonly replace?: boolean;
}

let createHealResolution!: <TContext>(
  previous: HitPoints, next: HitPoints, amount: number, healed: number, revived: boolean, context: TContext,
) => HealResolution<TContext>;

export class HealResolution<TContext = undefined> {
  private constructor(
    readonly previous: HitPoints, readonly next: HitPoints, readonly amount: number,
    readonly healed: number, readonly revived: boolean, readonly context: TContext,
  ) { Object.freeze(this); }

  static {
    createHealResolution = (previous, next, amount, healed, revived, context) =>
      new HealResolution(previous, next, amount, healed, revived, context);
  }
}

let createTemporaryHpResolution!: <TContext>(
  previous: HitPoints, next: HitPoints, amount: number, replaced: boolean, context: TContext,
) => TemporaryHpResolution<TContext>;

export class TemporaryHpResolution<TContext = undefined> {
  private constructor(
    readonly previous: HitPoints, readonly next: HitPoints, readonly amount: number,
    readonly replaced: boolean, readonly context: TContext,
  ) { Object.freeze(this); }

  static {
    createTemporaryHpResolution = (previous, next, amount, replaced, context) =>
      new TemporaryHpResolution(previous, next, amount, replaced, context);
  }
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
    const zeroHpRule = options?.zeroHpRule ?? target.hitPoints.zeroHpRule;
    const knockOut = options?.knockOut ?? false;
    const afterTemp = beforeDmg.amount - Math.min(target.hitPoints.temporary, beforeDmg.amount);
    const decision = !knockOut && beforeDmg.amount > 0 && target.hitPoints.current > 0 && afterTemp >= target.hitPoints.current
      ? await runBeforeZeroHp(target.hitPoints, beforeDmg.amount, afterTemp - target.hitPoints.current, zeroHpRule, context, interceptors)
      : undefined;
    const resolution = buildDamageResolution(defended, target.hitPoints, beforeDmg.amount, decision, knockOut, zeroHpRule, context);
    await runObservers(createDamageResolvedEvent(resolution, context), interceptors, (i, e) => i.damageResolved?.(e));
    return resolution;
  }

  async resolveHeal(
    target: DefenseSubject,
    amount: number,
    ...args: OptionsArgs<TContext, ResolveHealOptions<TContext>>
  ): Promise<HealResolution<TContext>> {
    assertSafeIntegerAtLeast(amount, 0, "amount");
    const options = args[0];
    const interceptors = this.#registry.snapshot(options?.interceptors);
    const context = options?.context as TContext;
    const event = await runTransform(
      createBeforeHealEvent(target.hitPoints, amount + 0, context),
      interceptors, (i, e) => i.beforeHeal?.(e), (v): v is BeforeHealEvent<TContext> => v instanceof BeforeHealEvent,
    );
    const previous = target.hitPoints;
    const healed = Math.min(previous.max - previous.current, event.amount);
    const next = healed === 0 ? previous : buildNextHitPoints(previous, previous.current + healed, previous.temporary);
    const resolution = createHealResolution(previous, next, event.amount, healed, previous.current === 0 && next.current > 0, context);
    await runObservers(createHealResolvedEvent(resolution, context), interceptors, (i, e) => i.healResolved?.(e));
    return resolution;
  }

  async resolveTemporaryHp(
    target: DefenseSubject,
    amount: number,
    options?: ResolveTemporaryHpOptions<TContext>,
  ): Promise<TemporaryHpResolution<TContext>> {
    assertSafeIntegerAtLeast(amount, 0, "amount");
    const interceptors = this.#registry.snapshot(options?.interceptors);
    const context = options?.context as TContext;
    const previous = target.hitPoints;
    const initialDecision = amount === 0 ? "keep" : (options?.replace || amount > previous.temporary) ? "replace" : "keep";
    let event = createBeforeTemporaryHpEvent(previous, amount + 0, initialDecision, context);
    for (const interceptor of interceptors) {
      if (interceptor.beforeTemporaryHp === undefined) continue;
      const next = await interceptor.beforeTemporaryHp(event);
      if (next instanceof BeforeTemporaryHpEvent) event = next;
    }
    const replaced = event.decision === "replace" && event.amount > 0;
    const next = replaced && event.amount !== previous.temporary ? buildNextHitPoints(previous, previous.current, event.amount) : previous;
    const resolution = createTemporaryHpResolution(previous, next, event.amount, replaced, context);
    const resolvedEvent = createTemporaryHpResolvedEvent(resolution, context);
    for (const interceptor of interceptors) {
      if (interceptor.temporaryHpResolved !== undefined) await interceptor.temporaryHpResolved(resolvedEvent);
    }
    return resolution;
  }
}
