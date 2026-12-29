import type { DamageResult } from "../damage/index.js";
import type { PrioritizedInterceptor } from "../internal/interceptors.js";
import { assertIntegerInRange, assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { DamageDefenses } from "./damage-defenses.js";
import type { DefendedDamage } from "./defended-damage.js";
import type { HitPoints, ZeroHpRule } from "./hit-points.js";
import type { DamageResolution, HealResolution, TemporaryHpResolution } from "./defense-resolver.js";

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

let createZeroHpDecision!: (kind: "leave-at" | "knock-out", hitPoints: number, source?: string) => ZeroHpDecision;

export class ZeroHpDecision {
  readonly kind: "leave-at" | "knock-out";
  readonly hitPoints: number;
  readonly source?: string;

  private constructor(kind: "leave-at" | "knock-out", hitPoints: number, source?: string) {
    this.kind = kind;
    this.hitPoints = hitPoints;
    if (source !== undefined) this.source = source;
    Object.freeze(this);
  }

  static {
    createZeroHpDecision = (kind, hitPoints, source) => new ZeroHpDecision(kind, hitPoints, source);
  }
}

export let createBeforeZeroHpEvent!: <TContext>(
  hitPoints: HitPoints, damage: number, overflow: number, massiveDamage: boolean, zeroHpRule: ZeroHpRule, context: TContext,
) => BeforeZeroHpEvent<TContext>;

export class BeforeZeroHpEvent<TContext = undefined> {
  private constructor(
    readonly hitPoints: HitPoints, readonly damage: number, readonly overflow: number,
    readonly massiveDamage: boolean, readonly zeroHpRule: ZeroHpRule, readonly context: TContext,
  ) { Object.freeze(this); }

  static {
    createBeforeZeroHpEvent = (hitPoints, damage, overflow, massiveDamage, zeroHpRule, context) =>
      new BeforeZeroHpEvent(hitPoints, damage, overflow, massiveDamage, zeroHpRule, context);
  }

  leaveAt(hitPoints: number, source?: string): ZeroHpDecision {
    assertIntegerInRange(hitPoints, 1, this.hitPoints.max, "hitPoints");
    return createZeroHpDecision("leave-at", hitPoints, source);
  }

  knockOut(source?: string): ZeroHpDecision {
    return createZeroHpDecision("knock-out", 1, source);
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

export let createBeforeHealEvent!: <TContext>(
  hitPoints: HitPoints, amount: number, context: TContext, source?: string,
) => BeforeHealEvent<TContext>;

export class BeforeHealEvent<TContext = undefined> {
  readonly source?: string;
  private constructor(
    readonly hitPoints: HitPoints, readonly amount: number, readonly context: TContext, source?: string,
  ) {
    if (source !== undefined) this.source = source;
    Object.freeze(this);
  }

  static {
    createBeforeHealEvent = (hitPoints, amount, context, source) =>
      new BeforeHealEvent(hitPoints, amount, context, source);
  }

  withAmount(amount: number, source?: string): BeforeHealEvent<TContext> {
    assertSafeIntegerAtLeast(amount, 0, "amount");
    return new BeforeHealEvent(this.hitPoints, amount + 0, this.context, source ?? this.source);
  }
}

export let createHealResolvedEvent!: <TContext>(
  outcome: HealResolution<TContext>, context: TContext,
) => HealResolvedEvent<TContext>;

export class HealResolvedEvent<TContext = undefined> {
  private constructor(readonly outcome: HealResolution<TContext>, readonly context: TContext) {
    Object.freeze(this);
  }

  static {
    createHealResolvedEvent = (outcome, context) => new HealResolvedEvent(outcome, context);
  }
}

export type TemporaryHpDecision = "keep" | "replace";

export let createBeforeTemporaryHpEvent!: <TContext>(
  hitPoints: HitPoints, amount: number, decision: TemporaryHpDecision, context: TContext, source?: string,
) => BeforeTemporaryHpEvent<TContext>;

export class BeforeTemporaryHpEvent<TContext = undefined> {
  readonly source?: string;
  private constructor(
    readonly hitPoints: HitPoints, readonly amount: number, readonly decision: TemporaryHpDecision,
    readonly context: TContext, source?: string,
  ) {
    if (source !== undefined) this.source = source;
    Object.freeze(this);
  }

  static {
    createBeforeTemporaryHpEvent = (hitPoints, amount, decision, context, source) =>
      new BeforeTemporaryHpEvent(hitPoints, amount, decision, context, source);
  }

  #with(patch: { amount?: number; decision: TemporaryHpDecision; source?: string }): BeforeTemporaryHpEvent<TContext> {
    return new BeforeTemporaryHpEvent(
      this.hitPoints,
      patch.amount ?? this.amount,
      patch.decision,
      this.context,
      patch.source ?? this.source,
    );
  }

  withAmount(amount: number, source?: string): BeforeTemporaryHpEvent<TContext> {
    assertSafeIntegerAtLeast(amount, 0, "amount");
    const normalized = amount + 0;
    const decision: TemporaryHpDecision =
      normalized === 0 ? "keep" : normalized > this.hitPoints.temporary ? "replace" : "keep";
    return this.#with(source !== undefined ? { amount: normalized, decision, source } : { amount: normalized, decision });
  }

  replace(source?: string): BeforeTemporaryHpEvent<TContext> {
    return this.#with(source !== undefined ? { decision: "replace", source } : { decision: "replace" });
  }

  keep(source?: string): BeforeTemporaryHpEvent<TContext> {
    return this.#with(source !== undefined ? { decision: "keep", source } : { decision: "keep" });
  }
}

export let createTemporaryHpResolvedEvent!: <TContext>(
  outcome: TemporaryHpResolution<TContext>, context: TContext,
) => TemporaryHpResolvedEvent<TContext>;

export class TemporaryHpResolvedEvent<TContext = undefined> {
  private constructor(readonly outcome: TemporaryHpResolution<TContext>, readonly context: TContext) {
    Object.freeze(this);
  }

  static {
    createTemporaryHpResolvedEvent = (outcome, context) => new TemporaryHpResolvedEvent(outcome, context);
  }
}

export interface DefenseInterceptor<TContext = undefined> extends PrioritizedInterceptor {
  beforeDefenses?(event: BeforeDefensesEvent<TContext>): MaybePromise<BeforeDefensesEvent<TContext> | void>;
  beforeDamage?(event: BeforeDamageEvent<TContext>): MaybePromise<BeforeDamageEvent<TContext> | void>;
  beforeZeroHp?(event: BeforeZeroHpEvent<TContext>): MaybePromise<ZeroHpDecision | void>;
  damageResolved?(event: DamageResolvedEvent<TContext>): MaybePromise<void>;
  beforeHeal?(event: BeforeHealEvent<TContext>): MaybePromise<BeforeHealEvent<TContext> | void>;
  healResolved?(event: HealResolvedEvent<TContext>): MaybePromise<void>;
  beforeTemporaryHp?(event: BeforeTemporaryHpEvent<TContext>): MaybePromise<BeforeTemporaryHpEvent<TContext> | void>;
  temporaryHpResolved?(event: TemporaryHpResolvedEvent<TContext>): MaybePromise<void>;
}
