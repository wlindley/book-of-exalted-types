import type { DamageResult } from "../damage/index.js";
import type { MaybePromise, PrioritizedInterceptor } from "../internal/interceptors.js";
import { assertIntegerInRange, assertNonNegativeFinite, assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { DamageDefenses } from "./damage-defenses.js";
import type { DefendedDamage } from "./defended-damage.js";
import type { HitPointDamageEffect, HitPoints, ZeroHpRule } from "./hit-points.js";

export let createDamageResolution!: <TContext>(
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

export let createHealResolution!: <TContext>(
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

export let createTemporaryHpResolution!: <TContext>(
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
    return this.#with({ multiplier: assertNonNegativeFinite(multiplier, "multiplier") });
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

abstract class ZeroHpDecisionBase {
  abstract readonly kind: "leave-at" | "knock-out";
  readonly source?: string;

  protected constructor(source?: string) {
    if (source !== undefined) this.source = source;
  }
}

let createLeaveAtDecision!: (hitPoints: number, source?: string) => LeaveAtZeroHpDecision;

export class LeaveAtZeroHpDecision extends ZeroHpDecisionBase {
  readonly kind = "leave-at" as const;

  private constructor(readonly hitPoints: number, source?: string) {
    super(source);
    Object.freeze(this);
  }

  static {
    createLeaveAtDecision = (hitPoints, source) => new LeaveAtZeroHpDecision(hitPoints, source);
  }
}

let createKnockOutDecision!: (source?: string) => KnockOutZeroHpDecision;

export class KnockOutZeroHpDecision extends ZeroHpDecisionBase {
  readonly kind = "knock-out" as const;

  private constructor(source?: string) {
    super(source);
    Object.freeze(this);
  }

  static {
    createKnockOutDecision = (source) => new KnockOutZeroHpDecision(source);
  }
}

export type ZeroHpDecision = LeaveAtZeroHpDecision | KnockOutZeroHpDecision;

export function isZeroHpDecision(value: unknown): value is ZeroHpDecision {
  return value instanceof ZeroHpDecisionBase;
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

  leaveAt(hitPoints: number, source?: string): LeaveAtZeroHpDecision {
    assertIntegerInRange(hitPoints, 1, this.hitPoints.max, "hitPoints");
    return createLeaveAtDecision(hitPoints, source);
  }

  knockOut(source?: string): KnockOutZeroHpDecision {
    return createKnockOutDecision(source);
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

  #with(patch: {
    amount?: number; decision: TemporaryHpDecision; source?: string | undefined;
  }): BeforeTemporaryHpEvent<TContext> {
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
    return this.#with({ amount: normalized, decision, source });
  }

  replace(source?: string): BeforeTemporaryHpEvent<TContext> {
    return this.#with({ decision: "replace", source });
  }

  keep(source?: string): BeforeTemporaryHpEvent<TContext> {
    return this.#with({ decision: "keep", source });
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
