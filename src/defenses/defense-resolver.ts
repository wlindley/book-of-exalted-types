import type { DamageResult } from "../damage/index.js";
import { damageDefenses, type DamageDefenses } from "./damage-defenses.js";
import { evaluateDefenses, type DefendedDamage } from "./defended-damage.js";
import { HitPointDamageEffect, HitPoints } from "./hit-points.js";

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

function applyDamageToHitPoints<TContext>(
  defended: DefendedDamage,
  previous: HitPoints,
  context: TContext,
): DamageResolution<TContext> {
  const amount = defended.total;
  if (amount === 0) {
    return createDamageResolution(defended, previous, previous, 0, 0, 0, 0, HitPointDamageEffect.NONE, context);
  }
  const temporaryAbsorbed = Math.min(previous.temporary, amount);
  const afterTemp = amount - temporaryAbsorbed;
  const hitPointsLost = Math.min(previous.current, afterTemp);
  const overflow = afterTemp - hitPointsLost;
  const nextCurrent = previous.current - hitPointsLost;
  const next = new HitPoints({
    baseMax: previous.baseMax,
    maxReduction: previous.maxReduction,
    current: nextCurrent,
    temporary: previous.temporary - temporaryAbsorbed,
  });
  const effect = nextCurrent === 0 ? HitPointDamageEffect.DROPPED_TO_ZERO : HitPointDamageEffect.DAMAGED;
  return createDamageResolution(
    defended,
    previous,
    next,
    amount,
    temporaryAbsorbed,
    hitPointsLost,
    overflow,
    effect,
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
    return applyDamageToHitPoints(defended, target.hitPoints, options?.context as TContext);
  }
}
