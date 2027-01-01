import { Die } from "../dice/index.js";
import { assertD20Face, assertSafeInteger, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { DiceModifierSpec, FlatModifierSpec, type ModifierSpec } from "./modifiers.js";
import { createOutcomeOverride, type OutcomeOverride } from "./outcome.js";
import type { D20RerollRule } from "./reroll-rule.js";
import {
  HighestDiePolicy,
  LowestDiePolicy,
  SINGLE_D20_POLICY,
  type D20SelectionPolicy,
} from "./selection-policy.js";
import type { TargetOutcomeEvaluator } from "./target-outcome.js";

export interface AdvantageSource {
  readonly count: number;
  readonly source?: string;
}

export interface D20Floor {
  readonly minValue: number;
  readonly source?: string;
}

export interface FixedD20 {
  readonly value: number;
  readonly source?: string;
}

export interface D20TestInit<TContext = undefined> {
  readonly context: TContext;
  readonly modifiers?: readonly ModifierSpec[];
  readonly advantageSources?: readonly AdvantageSource[];
  readonly disadvantageSources?: readonly AdvantageSource[];
  readonly customSelectionPolicy?: D20SelectionPolicy;
  readonly floors?: readonly D20Floor[];
  readonly rerollRules?: readonly D20RerollRule[];
  readonly fixedD20?: FixedD20;
  readonly forcedOutcome?: OutcomeOverride;
  readonly evaluator?: TargetOutcomeEvaluator;
}

function freezeEntries<T>(
  entries: readonly T[] | undefined,
  freeze: (entry: T) => T,
): readonly T[] {
  return Object.freeze((entries ?? []).map(freeze));
}

function copyEntries<T>(entries: readonly T[] | undefined): readonly T[] {
  return Object.freeze([...(entries ?? [])]);
}

function freezeAdvantageSource(entry: AdvantageSource): AdvantageSource {
  assertSafeIntegerAtLeast(entry.count, 2, "count");
  return Object.freeze(
    entry.source !== undefined ? { count: entry.count, source: entry.source } : { count: entry.count },
  );
}

function freezeFloor(entry: D20Floor): D20Floor {
  assertD20Face(entry.minValue, "minValue");
  return Object.freeze(
    entry.source !== undefined
      ? { minValue: entry.minValue, source: entry.source }
      : { minValue: entry.minValue },
  );
}

function freezeFixedD20(entry: FixedD20): FixedD20 {
  assertD20Face(entry.value, "value");
  return Object.freeze(
    entry.source !== undefined ? { value: entry.value, source: entry.source } : { value: entry.value },
  );
}

function createAdvantageSource(countOrSource?: number | string, source?: string): AdvantageSource {
  const count = typeof countOrSource === "number" ? countOrSource : 2;
  const label = typeof countOrSource === "string" ? countOrSource : source;
  return label !== undefined ? { count, source: label } : { count };
}

function maxDieCount(sources: readonly AdvantageSource[]): number {
  let max = 2;
  for (const entry of sources) {
    if (entry.count > max) max = entry.count;
  }
  return max;
}

export class D20Test<TContext = undefined> {
  readonly context: TContext;
  readonly modifiers: readonly ModifierSpec[];
  readonly advantageSources: readonly AdvantageSource[];
  readonly disadvantageSources: readonly AdvantageSource[];
  readonly customSelectionPolicy: D20SelectionPolicy | undefined;
  readonly floors: readonly D20Floor[];
  readonly rerollRules: readonly D20RerollRule[];
  readonly fixedD20: FixedD20 | undefined;
  readonly forcedOutcome: OutcomeOverride | undefined;
  readonly evaluator: TargetOutcomeEvaluator | undefined;

  constructor(init: D20TestInit<TContext>) {
    if (init.customSelectionPolicy !== undefined) {
      assertSafeIntegerAtLeast(init.customSelectionPolicy.dieCount, 1, "policy.dieCount");
    }
    this.context = init.context;
    this.modifiers = copyEntries(init.modifiers);
    this.advantageSources = freezeEntries(init.advantageSources, freezeAdvantageSource);
    this.disadvantageSources = freezeEntries(init.disadvantageSources, freezeAdvantageSource);
    this.customSelectionPolicy = init.customSelectionPolicy;
    this.floors = freezeEntries(init.floors, freezeFloor);
    this.rerollRules = copyEntries(init.rerollRules);
    this.fixedD20 = init.fixedD20 !== undefined ? freezeFixedD20(init.fixedD20) : undefined;
    this.forcedOutcome =
      init.forcedOutcome !== undefined
        ? createOutcomeOverride(init.forcedOutcome.succeeded, init.forcedOutcome.source)
        : undefined;
    this.evaluator = init.evaluator;
    Object.freeze(this);
  }

  get hasAdvantage(): boolean {
    return this.advantageSources.length > 0 && this.disadvantageSources.length === 0;
  }

  get hasDisadvantage(): boolean {
    return this.disadvantageSources.length > 0 && this.advantageSources.length === 0;
  }

  get selectionPolicy(): D20SelectionPolicy {
    if (this.customSelectionPolicy !== undefined) return this.customSelectionPolicy;
    if (this.hasAdvantage) return new HighestDiePolicy(maxDieCount(this.advantageSources));
    if (this.hasDisadvantage) return new LowestDiePolicy(maxDieCount(this.disadvantageSources));
    return SINGLE_D20_POLICY;
  }

  get floor(): D20Floor | undefined {
    let highest: D20Floor | undefined;
    for (const entry of this.floors) {
      if (highest === undefined || entry.minValue > highest.minValue) highest = entry;
    }
    return highest;
  }

  #toInit(): D20TestInit<TContext> {
    return {
      context: this.context,
      modifiers: this.modifiers,
      advantageSources: this.advantageSources,
      disadvantageSources: this.disadvantageSources,
      floors: this.floors,
      rerollRules: this.rerollRules,
      ...(this.customSelectionPolicy !== undefined
        ? { customSelectionPolicy: this.customSelectionPolicy }
        : {}),
      ...(this.fixedD20 !== undefined ? { fixedD20: this.fixedD20 } : {}),
      ...(this.forcedOutcome !== undefined ? { forcedOutcome: this.forcedOutcome } : {}),
      ...(this.evaluator !== undefined ? { evaluator: this.evaluator } : {}),
    };
  }

  #with(patch: Partial<D20TestInit<TContext>>): D20Test<TContext> {
    return new D20Test({ ...this.#toInit(), ...patch });
  }

  #addModifier(
    countOrModifier: number,
    dieOrSource: Die | string | undefined,
    source: string | undefined,
    sign: 1 | -1,
  ): D20Test<TContext> {
    if (dieOrSource instanceof Die) {
      assertSafeIntegerAtLeast(countOrModifier, 0, "count");
      if (countOrModifier === 0) return this;
      const spec = new DiceModifierSpec(countOrModifier, dieOrSource, sign, source);
      return this.#with({ modifiers: [...this.modifiers, spec] });
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) return this;
    const spec = new FlatModifierSpec(sign * countOrModifier, dieOrSource);
    return this.#with({ modifiers: [...this.modifiers, spec] });
  }

  plus(modifier: number, source?: string): D20Test<TContext>;
  plus(count: number, die: Die, source?: string): D20Test<TContext>;
  plus(countOrModifier: number, dieOrSource?: Die | string, source?: string): D20Test<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, source, 1);
  }

  minus(modifier: number, source?: string): D20Test<TContext>;
  minus(count: number, die: Die, source?: string): D20Test<TContext>;
  minus(countOrModifier: number, dieOrSource?: Die | string, source?: string): D20Test<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, source, -1);
  }

  withAdvantage(source?: string): D20Test<TContext>;
  withAdvantage(count: number, source?: string): D20Test<TContext>;
  withAdvantage(countOrSource?: number | string, source?: string): D20Test<TContext> {
    const entry = createAdvantageSource(countOrSource, source);
    return this.#with({ advantageSources: [...this.advantageSources, entry] });
  }

  withDisadvantage(source?: string): D20Test<TContext>;
  withDisadvantage(count: number, source?: string): D20Test<TContext>;
  withDisadvantage(countOrSource?: number | string, source?: string): D20Test<TContext> {
    const entry = createAdvantageSource(countOrSource, source);
    return this.#with({ disadvantageSources: [...this.disadvantageSources, entry] });
  }

  withSelectionPolicy(policy: D20SelectionPolicy): D20Test<TContext> {
    return this.#with({ customSelectionPolicy: policy });
  }

  withFloor(minValue: number, source?: string): D20Test<TContext> {
    const entry: D20Floor = source !== undefined ? { minValue, source } : { minValue };
    return this.#with({ floors: [...this.floors, entry] });
  }

  withRerollRule(rule: D20RerollRule): D20Test<TContext> {
    return this.#with({ rerollRules: [...this.rerollRules, rule] });
  }

  withFixedD20(value: number, source?: string): D20Test<TContext> {
    const fixed: FixedD20 = source !== undefined ? { value, source } : { value };
    return this.#with({ fixedD20: fixed });
  }

  withForcedOutcome(succeeded: boolean, source?: string): D20Test<TContext> {
    const forcedOutcome: OutcomeOverride =
      source !== undefined ? { succeeded, source } : { succeeded };
    return this.#with({ forcedOutcome });
  }

  withEvaluator(evaluator: TargetOutcomeEvaluator): D20Test<TContext> {
    return this.#with({ evaluator });
  }

  withContext<U>(context: U): D20Test<U> {
    return new D20Test<U>({ ...this.#toInit(), context });
  }
}

export function d20Test(): D20Test<undefined>;
export function d20Test<TContext>(context: TContext): D20Test<TContext>;
export function d20Test<TContext = undefined>(context?: TContext): D20Test<TContext> {
  return new D20Test<TContext>({ context: context as TContext });
}
