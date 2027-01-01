import {
  InterceptorRegistry, runObservers, runTransform,
  type ContextField, type MaybePromise, type OptionsArgs, type PrioritizedInterceptor,
} from "../internal/interceptors.js";
import { assertIntegerInRange, assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { NonExhaustionCondition } from "./condition-type.js";
import {
  Conditions, MAX_EXHAUSTION, normalizeNonExhaustion, sameEntry, type ConditionEntry, type ConditionEntryOptions,
  type ConditionRemovalFilter, type ConditionSubject,
} from "./conditions.js";
import {
  UNIT_SECONDS, assertNonEmptyId, normalizeDuration, resolveTimeSeconds, type ConditionDuration,
  type RestType, type TimeDurationSpec, type TurnPhase,
} from "./duration.js";

export interface ApplyConditionChange { readonly kind: "apply-condition"; readonly condition: NonExhaustionCondition; readonly options?: ConditionEntryOptions }
export interface RemoveConditionChange { readonly kind: "remove-condition"; readonly condition: NonExhaustionCondition; readonly filter?: ConditionRemovalFilter }
export interface IncreaseExhaustionChange { readonly kind: "increase-exhaustion"; readonly levels: number }
export interface ReduceExhaustionChange { readonly kind: "reduce-exhaustion"; readonly levels: number }
export interface AdvanceTimeChange { readonly kind: "advance-time"; readonly spec: TimeDurationSpec }
export interface AdvanceTurnChange { readonly kind: "advance-turn"; readonly actorId: string; readonly phase: TurnPhase }
export interface FinishRestChange { readonly kind: "finish-rest"; readonly rest: RestType }
export interface EndConcentrationChange { readonly kind: "end-concentration"; readonly casterId: string; readonly effectId?: string }

export type ConditionChange =
  | ApplyConditionChange | RemoveConditionChange | IncreaseExhaustionChange | ReduceExhaustionChange
  | AdvanceTimeChange | AdvanceTurnChange | FinishRestChange | EndConcentrationChange;
export type ConditionChangeKind = ConditionChange["kind"];
export type ConditionChangeOf<K extends ConditionChangeKind> = Extract<ConditionChange, { readonly kind: K }>;

function freezeFilter(filter: ConditionRemovalFilter): ConditionRemovalFilter {
  const result: { source?: string; originId?: string } = {};
  if (filter.source !== undefined) result.source = filter.source;
  if (filter.originId !== undefined) result.originId = assertNonEmptyId(filter.originId, "originId");
  return Object.freeze(result);
}

function freezeOptions(options: ConditionEntryOptions): ConditionEntryOptions {
  const result: { source?: string; originId?: string; duration?: ConditionDuration } = {};
  if (options.source !== undefined) result.source = options.source;
  if (options.originId !== undefined) result.originId = assertNonEmptyId(options.originId, "originId");
  if (options.duration !== undefined) result.duration = normalizeDuration(options.duration);
  return Object.freeze(result);
}

function freezeTimeSpec(spec: TimeDurationSpec): TimeDurationSpec {
  resolveTimeSeconds(spec, 0);
  const result: Record<string, number> = {};
  for (const [unit] of UNIT_SECONDS) {
    const value = spec[unit];
    if (value !== undefined) result[unit] = value + 0;
  }
  return Object.freeze(result) as TimeDurationSpec;
}

export function applyCondition(condition: NonExhaustionCondition, sourceOrOptions?: string | ConditionEntryOptions): ApplyConditionChange {
  const normalized = normalizeNonExhaustion(condition);
  const options = typeof sourceOrOptions === "string" ? { source: sourceOrOptions } : sourceOrOptions;
  return Object.freeze(options !== undefined ? { kind: "apply-condition", condition: normalized, options: freezeOptions(options) } : { kind: "apply-condition", condition: normalized });
}
export function removeCondition(condition: NonExhaustionCondition, sourceOrFilter?: string | ConditionRemovalFilter): RemoveConditionChange {
  const normalized = normalizeNonExhaustion(condition);
  const filter = typeof sourceOrFilter === "string" ? { source: sourceOrFilter } : sourceOrFilter;
  return Object.freeze(filter !== undefined ? { kind: "remove-condition", condition: normalized, filter: freezeFilter(filter) } : { kind: "remove-condition", condition: normalized });
}
export function increaseExhaustionBy(levels: number): IncreaseExhaustionChange {
  assertSafeIntegerAtLeast(levels, 0, "levels");
  return Object.freeze({ kind: "increase-exhaustion", levels: levels + 0 });
}
export function reduceExhaustionBy(levels: number): ReduceExhaustionChange {
  assertSafeIntegerAtLeast(levels, 0, "levels");
  return Object.freeze({ kind: "reduce-exhaustion", levels: levels + 0 });
}
export function advanceTime(spec: TimeDurationSpec): AdvanceTimeChange { return Object.freeze({ kind: "advance-time", spec: freezeTimeSpec(spec) }); }
export function advanceTurn(actorId: string, phase: TurnPhase): AdvanceTurnChange {
  return Object.freeze({ kind: "advance-turn", actorId: assertNonEmptyId(actorId, "actorId"), phase });
}
export function finishRest(rest: RestType): FinishRestChange { return Object.freeze({ kind: "finish-rest", rest }); }
export function endConcentration(casterId: string, effectId?: string): EndConcentrationChange {
  const caster = assertNonEmptyId(casterId, "casterId");
  return Object.freeze(effectId !== undefined ? { kind: "end-concentration", casterId: caster, effectId: assertNonEmptyId(effectId, "effectId") } : { kind: "end-concentration", casterId: caster });
}

let createBeforeChangeEvent!: <TContext, TChange extends ConditionChange>(
  previous: Conditions, proposed: Conditions, change: TChange, prevented: boolean, context: TContext, preventedReason?: string,
) => BeforeConditionChangeEvent<TContext, TChange>;

export class BeforeConditionChangeEvent<TContext = undefined, TChange extends ConditionChange = ConditionChange> {
  readonly preventedReason?: string;
  private constructor(
    readonly previous: Conditions, readonly proposed: Conditions, readonly change: TChange,
    readonly prevented: boolean, readonly context: TContext, preventedReason?: string,
  ) {
    if (preventedReason !== undefined) this.preventedReason = preventedReason;
    Object.freeze(this);
  }
  static { createBeforeChangeEvent = (p, n, c, pr, ctx, r) => new BeforeConditionChangeEvent(p, n, c, pr, ctx, r); }
  #with(patch: { proposed: Conditions; prevented?: boolean; preventedReason?: string | undefined }): BeforeConditionChangeEvent<TContext, TChange> {
    return new BeforeConditionChangeEvent(
      this.previous,
      patch.proposed,
      this.change,
      patch.prevented ?? this.prevented,
      this.context,
      patch.preventedReason ?? this.preventedReason,
    );
  }
  prevent(reason?: string): BeforeConditionChangeEvent<TContext, TChange> {
    return this.#with({ proposed: this.previous, prevented: true, preventedReason: reason });
  }
  retain(entry: ConditionEntry): BeforeConditionChangeEvent<TContext, TChange> {
    if (!this.previous.entries.some((e) => sameEntry(e, entry))) return this;
    if (this.proposed.entries.some((e) => sameEntry(e, entry))) return this;
    const proposed = new Conditions({
      entries: [...this.proposed.entries, entry],
      immunities: this.proposed.immunities,
      exhaustion: this.proposed.exhaustion,
    });
    return this.#with({ proposed });
  }
  withExhaustion(level: number): BeforeConditionChangeEvent<TContext, TChange> {
    assertIntegerInRange(level, 0, MAX_EXHAUSTION, "exhaustion");
    if (this.prevented) return this;
    return this.#with({ proposed: this.proposed.withExhaustion(level) });
  }
}

let createTransition!: <TContext, TChange extends ConditionChange>(
  previous: Conditions, next: Conditions, change: TChange, prevented: boolean, context: TContext, preventedReason?: string,
) => ConditionTransition<TContext, TChange>;

export class ConditionTransition<TContext = undefined, TChange extends ConditionChange = ConditionChange> {
  readonly preventedReason?: string;
  private constructor(
    readonly previous: Conditions, readonly next: Conditions, readonly change: TChange,
    readonly prevented: boolean, readonly context: TContext, preventedReason?: string,
  ) {
    if (preventedReason !== undefined) this.preventedReason = preventedReason;
    Object.freeze(this);
  }
  static { createTransition = (p, n, c, pr, ctx, r) => new ConditionTransition(p, n, c, pr, ctx, r); }

  get added(): readonly ConditionEntry[] {
    return Object.freeze(this.next.entries.filter((e) => !this.previous.entries.some((p) => sameEntry(p, e))));
  }

  get removed(): readonly ConditionEntry[] {
    return Object.freeze(this.previous.entries.filter((e) => !this.next.entries.some((n) => sameEntry(n, e))));
  }

  get exhaustionDelta(): number {
    return this.next.exhaustion - this.previous.exhaustion + 0;
  }
}

let createResolvedEvent!: <TContext, TChange extends ConditionChange>(
  outcome: ConditionTransition<TContext, TChange>, context: TContext,
) => ConditionResolvedEvent<TContext, TChange>;

export class ConditionResolvedEvent<TContext = undefined, TChange extends ConditionChange = ConditionChange> {
  private constructor(readonly outcome: ConditionTransition<TContext, TChange>, readonly context: TContext) { Object.freeze(this); }
  static { createResolvedEvent = (outcome, context) => new ConditionResolvedEvent(outcome, context); }
}

export interface ConditionInterceptor<TContext = undefined, TChange extends ConditionChange = ConditionChange> extends PrioritizedInterceptor {
  beforeChange?(event: BeforeConditionChangeEvent<TContext, TChange>): MaybePromise<BeforeConditionChangeEvent<TContext, TChange> | void>;
  resolved?(event: ConditionResolvedEvent<TContext, TChange>): MaybePromise<void>;
}

export type ResolveConditionOptions<TContext = undefined> = ContextField<TContext> & {
  readonly interceptors?: readonly ConditionInterceptor<TContext>[];
};

function applyChange(previous: Conditions, change: ConditionChange): Conditions {
  switch (change.kind) {
    case "apply-condition": return previous.withCondition(change.condition, change.options);
    case "remove-condition": return previous.withoutCondition(change.condition, change.filter);
    case "increase-exhaustion": return previous.increaseExhaustionBy(change.levels);
    case "reduce-exhaustion": return previous.reduceExhaustionBy(change.levels);
    case "advance-time": return previous.advanceTime(change.spec);
    case "advance-turn": return previous.advanceTurn(change.actorId, change.phase);
    case "finish-rest": return previous.finishRest(change.rest);
    case "end-concentration": return previous.endConcentration(change.casterId, change.effectId);
  }
}

function scopeInterceptor<TContext, K extends ConditionChangeKind>(
  kind: K, interceptor: ConditionInterceptor<TContext, ConditionChangeOf<K>>,
): ConditionInterceptor<TContext> {
  return {
    ...(interceptor.priority !== undefined ? { priority: interceptor.priority } : {}),
    beforeChange: (event) =>
      event.change.kind === kind
        ? (interceptor.beforeChange?.(event as BeforeConditionChangeEvent<TContext, ConditionChangeOf<K>>) as MaybePromise<BeforeConditionChangeEvent<TContext> | void>)
        : undefined,
    resolved: (event) =>
      event.outcome.change.kind === kind
        ? interceptor.resolved?.(event as ConditionResolvedEvent<TContext, ConditionChangeOf<K>>)
        : undefined,
  };
}

export class ConditionResolver<TContext = undefined> {
  readonly #registry = new InterceptorRegistry<ConditionInterceptor<TContext>>();
  register(interceptor: ConditionInterceptor<TContext>): () => void;
  register<K extends ConditionChangeKind>(kind: K, interceptor: ConditionInterceptor<TContext, ConditionChangeOf<K>>): () => void;
  register<K extends ConditionChangeKind>(
    kindOrInterceptor: K | ConditionInterceptor<TContext>,
    scoped?: ConditionInterceptor<TContext, ConditionChangeOf<K>>,
  ): () => void {
    const entry = typeof kindOrInterceptor === "string" ? scopeInterceptor(kindOrInterceptor, scoped!) : kindOrInterceptor;
    return this.#registry.register(entry);
  }
  async resolve<TChange extends ConditionChange>(
    subject: ConditionSubject, change: TChange, ...args: OptionsArgs<TContext, ResolveConditionOptions<TContext>>
  ): Promise<ConditionTransition<TContext, TChange>> {
    const options = args[0];
    const context = options?.context as TContext;
    const interceptors = this.#registry.snapshot(options?.interceptors);
    const previous = subject.conditions;
    const initial = createBeforeChangeEvent(previous, applyChange(previous, change), change, false, context);
    const finalEvent = await runTransform(
      initial, interceptors,
      (interceptor, event) => interceptor.beforeChange?.(event) as MaybePromise<BeforeConditionChangeEvent<TContext, TChange> | void>,
      (value): value is BeforeConditionChangeEvent<TContext, TChange> => value instanceof BeforeConditionChangeEvent,
    );
    const next = finalEvent.prevented ? previous : finalEvent.proposed;
    const transition = createTransition(previous, next, change, finalEvent.prevented, context, finalEvent.preventedReason);
    await runObservers(createResolvedEvent(transition, context), interceptors, (interceptor, event) => interceptor.resolved?.(event));
    return transition;
  }
}
