import { Die } from "../dice/index.js";
import { DiceModifierSpec, FlatModifierSpec, type ModifierSpec } from "./modifiers.js";
import type { D20RerollRule } from "./reroll-rule.js";
import {
  HighestDiePolicy,
  LowestDiePolicy,
  SINGLE_D20_POLICY,
  type D20SelectionPolicy,
} from "./selection-policy.js";
import { assertD20Face, assertSafeInteger, assertSafeIntegerAtLeast } from "./validation.js";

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

interface D20TestInit<TContext> {
  readonly context: TContext;
  readonly modifierSpecs: readonly ModifierSpec[];
  readonly advantageSources: readonly AdvantageSource[];
  readonly disadvantageSources: readonly AdvantageSource[];
  readonly customSelectionPolicy: D20SelectionPolicy | undefined;
  readonly floors: readonly D20Floor[];
  readonly rerollRules: readonly D20RerollRule[];
  readonly fixedD20: FixedD20 | undefined;
}

const modifierSpecsStore = new WeakMap<D20Test<unknown>, readonly ModifierSpec[]>();

export function readModifierSpecs<TContext>(test: D20Test<TContext>): readonly ModifierSpec[] {
  return modifierSpecsStore.get(test as D20Test<unknown>)!;
}

function createAdvantageSource(countOrSource?: number | string, source?: string): AdvantageSource {
  const count = typeof countOrSource === "number" ? countOrSource : 2;
  const label = typeof countOrSource === "string" ? countOrSource : source;
  assertSafeIntegerAtLeast(count, 2, "count");
  return Object.freeze(label !== undefined ? { count, source: label } : { count });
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
  readonly advantageSources: readonly AdvantageSource[];
  readonly disadvantageSources: readonly AdvantageSource[];
  readonly customSelectionPolicy: D20SelectionPolicy | undefined;
  readonly floors: readonly D20Floor[];
  readonly rerollRules: readonly D20RerollRule[];
  readonly fixedD20: FixedD20 | undefined;

  constructor(init: D20TestInit<TContext>) {
    this.context = init.context;
    this.advantageSources = Object.freeze([...init.advantageSources]);
    this.disadvantageSources = Object.freeze([...init.disadvantageSources]);
    this.customSelectionPolicy = init.customSelectionPolicy;
    this.floors = Object.freeze([...init.floors]);
    this.rerollRules = Object.freeze([...init.rerollRules]);
    this.fixedD20 = init.fixedD20;
    modifierSpecsStore.set(this as D20Test<unknown>, Object.freeze([...init.modifierSpecs]));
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
      modifierSpecs: readModifierSpecs(this),
      advantageSources: this.advantageSources,
      disadvantageSources: this.disadvantageSources,
      customSelectionPolicy: this.customSelectionPolicy,
      floors: this.floors,
      rerollRules: this.rerollRules,
      fixedD20: this.fixedD20,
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
    const existing = readModifierSpecs(this);
    if (dieOrSource instanceof Die) {
      assertSafeIntegerAtLeast(countOrModifier, 0, "count");
      if (countOrModifier === 0) return this;
      const spec = new DiceModifierSpec(countOrModifier, dieOrSource, sign, source);
      return this.#with({ modifierSpecs: [...existing, spec] });
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) return this;
    const spec = new FlatModifierSpec(sign * countOrModifier, dieOrSource);
    return this.#with({ modifierSpecs: [...existing, spec] });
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
    assertSafeIntegerAtLeast(policy.dieCount, 1, "policy.dieCount");
    return this.#with({ customSelectionPolicy: policy });
  }

  withFloor(minValue: number, source?: string): D20Test<TContext> {
    assertD20Face(minValue, "minValue");
    const entry: D20Floor = Object.freeze(
      source !== undefined ? { minValue, source } : { minValue },
    );
    return this.#with({ floors: [...this.floors, entry] });
  }

  withRerollRule(rule: D20RerollRule): D20Test<TContext> {
    return this.#with({ rerollRules: [...this.rerollRules, rule] });
  }

  withFixedD20(value: number, source?: string): D20Test<TContext> {
    assertD20Face(value, "value");
    const fixed: FixedD20 = Object.freeze(source !== undefined ? { value, source } : { value });
    return this.#with({ fixedD20: fixed });
  }

  withContext<U>(context: U): D20Test<U> {
    return new D20Test<U>({ ...this.#toInit(), context });
  }
}

export function d20Test(): D20Test<undefined>;
export function d20Test<TContext>(context: TContext): D20Test<TContext>;
export function d20Test<TContext = undefined>(context?: TContext): D20Test<TContext> {
  return new D20Test<TContext>({
    context: context as TContext,
    modifierSpecs: [],
    advantageSources: [],
    disadvantageSources: [],
    customSelectionPolicy: undefined,
    floors: [],
    rerollRules: [],
    fixedD20: undefined,
  });
}
