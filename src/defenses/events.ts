import type { DamageResult } from "../damage/index.js";
import type { PrioritizedInterceptor } from "../internal/interceptors.js";
import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { DamageDefenses } from "./damage-defenses.js";
import { assertValidMultiplier, type DefendedDamage } from "./defended-damage.js";
import type { HitPoints } from "./hit-points.js";
import type { DamageResolution } from "./defense-resolver.js";

type MaybePromise<T> = T | Promise<T>;

export let createBeforeDefensesEvent!: <TContext>(
  hitPoints: HitPoints, defenses: DamageDefenses, damage: DamageResult, multiplier: number, context: TContext,
) => BeforeDefensesEvent<TContext>;

export class BeforeDefensesEvent<TContext = undefined> {
  private constructor(
    readonly hitPoints: HitPoints, readonly defenses: DamageDefenses, readonly damage: DamageResult,
    readonly multiplier: number, readonly context: TContext,
  ) { Object.freeze(this); }

  static {
    createBeforeDefensesEvent = (hitPoints, defenses, damage, multiplier, context) =>
      new BeforeDefensesEvent(hitPoints, defenses, damage, multiplier, context);
  }

  #with(patch: {
    defenses?: DamageDefenses; damage?: DamageResult; multiplier?: number;
  }): BeforeDefensesEvent<TContext> {
    return new BeforeDefensesEvent(
      this.hitPoints,
      patch.defenses ?? this.defenses,
      patch.damage ?? this.damage,
      patch.multiplier ?? this.multiplier,
      this.context,
    );
  }

  withDefenses(defenses: DamageDefenses): BeforeDefensesEvent<TContext> {
    return this.#with({ defenses });
  }

  withDamage(damage: DamageResult): BeforeDefensesEvent<TContext> {
    return this.#with({ damage });
  }

  withMultiplier(multiplier: number): BeforeDefensesEvent<TContext> {
    return this.#with({ multiplier: assertValidMultiplier(multiplier) });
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
