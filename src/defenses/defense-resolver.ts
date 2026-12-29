import type { DamageResult } from "../damage/index.js";
import { damageDefenses, type DamageDefenses } from "./damage-defenses.js";
import { evaluateDefenses, type DefendedDamage } from "./defended-damage.js";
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
};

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
    createDamageResolution = (
      defended,
      previous,
      next,
      damage,
      temporaryAbsorbed,
      hitPointsLost,
      overflow,
      effect,
      context,
    ) =>
      new DamageResolution(
        defended,
        previous,
        next,
        damage,
        temporaryAbsorbed,
        hitPointsLost,
        overflow,
        effect,
        context,
      );
  }
}

function classifyZeroHpEffect(
  previous: HitPoints,
  nextCurrent: number,
  overflow: number,
  zeroHpRule: ZeroHpRule,
): HitPointDamageEffect {
  if (previous.current === 0) {
    return overflow >= previous.max
      ? HitPointDamageEffect.INSTANT_DEATH
      : HitPointDamageEffect.DAMAGED_AT_ZERO;
  }
  if (nextCurrent > 0) return HitPointDamageEffect.DAMAGED;
  if (zeroHpRule === ZeroHpRule.INSTANT_DEATH || overflow >= previous.max) {
    return HitPointDamageEffect.INSTANT_DEATH;
  }
  return HitPointDamageEffect.DROPPED_TO_ZERO;
}

function applyDamageToHitPoints<TContext>(
  defended: DefendedDamage,
  previous: HitPoints,
  knockOut: boolean,
  zeroHpRule: ZeroHpRule,
  context: TContext,
): DamageResolution<TContext> {
  const amount = defended.total;
  if (amount === 0) {
    return createDamageResolution(defended, previous, previous, 0, 0, 0, 0, HitPointDamageEffect.NONE, context);
  }
  const temporaryAbsorbed = Math.min(previous.temporary, amount);
  const afterTemp = amount - temporaryAbsorbed;
  if (knockOut && previous.current > 0 && afterTemp >= previous.current) {
    const next = new HitPoints({
      baseMax: previous.baseMax,
      maxReduction: previous.maxReduction,
      current: 1,
      temporary: previous.temporary - temporaryAbsorbed,
      zeroHpRule: previous.zeroHpRule,
    });
    return createDamageResolution(
      defended,
      previous,
      next,
      amount,
      temporaryAbsorbed,
      previous.current - 1,
      0,
      HitPointDamageEffect.KNOCKED_OUT,
      context,
    );
  }
  const hitPointsLost = Math.min(previous.current, afterTemp);
  const overflow = afterTemp - hitPointsLost;
  const nextCurrent = previous.current - hitPointsLost;
  const next = new HitPoints({
    baseMax: previous.baseMax,
    maxReduction: previous.maxReduction,
    current: nextCurrent,
    temporary: previous.temporary - temporaryAbsorbed,
    zeroHpRule: previous.zeroHpRule,
  });
  return createDamageResolution(
    defended,
    previous,
    next,
    amount,
    temporaryAbsorbed,
    hitPointsLost,
    overflow,
    classifyZeroHpEffect(previous, nextCurrent, overflow, zeroHpRule),
    context,
  );
}

export class DefenseResolver<TContext = undefined> {
  async resolveDamage(
    target: DefenseSubject,
    damage: DamageResult,
    ...args: OptionsArgs<TContext, ResolveDamageOptions<TContext>>
  ): Promise<DamageResolution<TContext>> {
    const options = args[0];
    const defended = evaluateDefenses(damage, target.damageDefenses ?? damageDefenses(), options?.multiplier ?? 1);
    return applyDamageToHitPoints(
      defended,
      target.hitPoints,
      options?.knockOut ?? false,
      options?.zeroHpRule ?? target.hitPoints.zeroHpRule,
      options?.context as TContext,
    );
  }
}
