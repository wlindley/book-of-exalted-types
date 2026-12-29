import type { DamageResult } from "../damage/index.js";
import type { PrioritizedInterceptor } from "../internal/interceptors.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { DamageDefenses } from "./damage-defenses.js";
import type { DefendedDamage } from "./defended-damage.js";
import type { HitPoints } from "./hit-points.js";
import type { DamageResolution } from "./defense-resolver.js";

export type MaybePromise<T> = T | Promise<T>;

export let createBeforeDefensesEvent!: <TContext>(
  hitPoints: HitPoints, defenses: DamageDefenses, damage: DamageResult, multiplier: number, adjustment: number, context: TContext,
) => BeforeDefensesEvent<TContext>;

export class BeforeDefensesEvent<TContext = undefined> {
  private constructor(
    readonly hitPoints: HitPoints, readonly defenses: DamageDefenses, readonly damage: DamageResult,
    readonly multiplier: number, readonly adjustment: number, readonly context: TContext,
  ) { Object.freeze(this); }

  static {
    createBeforeDefensesEvent = (hitPoints, defenses, damage, multiplier, adjustment, context) =>
      new BeforeDefensesEvent(hitPoints, defenses, damage, multiplier, adjustment, context);
  }

  withDefenses(defenses: DamageDefenses): BeforeDefensesEvent<TContext> {
    return new BeforeDefensesEvent(this.hitPoints, defenses, this.damage, this.multiplier, this.adjustment, this.context);
  }

  withDamage(damage: DamageResult): BeforeDefensesEvent<TContext> {
    return new BeforeDefensesEvent(this.hitPoints, this.defenses, damage, this.multiplier, this.adjustment, this.context);
  }

  withMultiplier(multiplier: number): BeforeDefensesEvent<TContext> {
    if (!Number.isFinite(multiplier) || multiplier < 0) {
      throw new RangeError(`multiplier must be a finite number >= 0, received ${multiplier}`);
    }
    return new BeforeDefensesEvent(this.hitPoints, this.defenses, this.damage, multiplier, this.adjustment, this.context);
  }

  withAdjustment(adjustment: number): BeforeDefensesEvent<TContext> {
    assertSafeInteger(adjustment, "adjustment");
    return new BeforeDefensesEvent(this.hitPoints, this.defenses, this.damage, this.multiplier, adjustment + 0, this.context);
  }
}

export let createBeforeDamageEvent!: <TContext>(
  hitPoints: HitPoints, defended: DefendedDamage, amount: number, context: TContext,
) => BeforeDamageEvent<TContext>;

export class BeforeDamageEvent<TContext = undefined> {
  private constructor(
    readonly hitPoints: HitPoints, readonly defended: DefendedDamage, readonly amount: number, readonly context: TContext,
  ) { Object.freeze(this); }

  static {
    createBeforeDamageEvent = (hitPoints, defended, amount, context) =>
      new BeforeDamageEvent(hitPoints, defended, amount, context);
  }

  withAmount(amount: number): BeforeDamageEvent<TContext> {
    assertSafeIntegerAtLeast(amount, 0, "amount");
    return new BeforeDamageEvent(this.hitPoints, this.defended, amount + 0, this.context);
  }
}

export let createDamageResolvedEvent!: <TContext>(
  outcome: DamageResolution<TContext>, context: TContext,
) => DamageResolvedEvent<TContext>;

export class DamageResolvedEvent<TContext = undefined> {
  private constructor(readonly outcome: DamageResolution<TContext>, readonly context: TContext) {
    Object.freeze(this);
  }

  static {
    createDamageResolvedEvent = (outcome, context) => new DamageResolvedEvent(outcome, context);
  }
}

export interface DefenseInterceptor<TContext = undefined> extends PrioritizedInterceptor {
  beforeDefenses?(event: BeforeDefensesEvent<TContext>): MaybePromise<BeforeDefensesEvent<TContext> | void>;
  beforeDamage?(event: BeforeDamageEvent<TContext>): MaybePromise<BeforeDamageEvent<TContext> | void>;
  damageResolved?(event: DamageResolvedEvent<TContext>): MaybePromise<void>;
}
