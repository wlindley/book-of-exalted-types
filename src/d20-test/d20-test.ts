import { Die } from "../dice/index.js";
import {
  DiceModifierSpec,
  FlatModifierSpec,
  type ModifierSpec,
} from "./modifiers.js";
import { assertSafeInteger, assertSafeIntegerAtLeast } from "./validation.js";

interface D20TestInit<TContext> {
  readonly context: TContext;
  readonly modifierSpecs: readonly ModifierSpec[];
}

const modifierSpecsStore = new WeakMap<D20Test<unknown>, readonly ModifierSpec[]>();

export function readModifierSpecs<TContext>(
  test: D20Test<TContext>,
): readonly ModifierSpec[] {
  return modifierSpecsStore.get(test as D20Test<unknown>)!;
}

export class D20Test<TContext = undefined> {
  readonly context: TContext;

  constructor(init: D20TestInit<TContext>) {
    this.context = init.context;
    modifierSpecsStore.set(
      this as D20Test<unknown>,
      Object.freeze([...init.modifierSpecs]),
    );
    Object.freeze(this);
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
      return new D20Test({ context: this.context, modifierSpecs: [...existing, spec] });
    }
    assertSafeInteger(countOrModifier, "modifier");
    if (countOrModifier === 0) return this;
    const spec = new FlatModifierSpec(sign * countOrModifier, dieOrSource);
    return new D20Test({ context: this.context, modifierSpecs: [...existing, spec] });
  }

  plus(modifier: number, source?: string): D20Test<TContext>;
  plus(count: number, die: Die, source?: string): D20Test<TContext>;
  plus(
    countOrModifier: number,
    dieOrSource?: Die | string,
    source?: string,
  ): D20Test<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, source, 1);
  }

  minus(modifier: number, source?: string): D20Test<TContext>;
  minus(count: number, die: Die, source?: string): D20Test<TContext>;
  minus(
    countOrModifier: number,
    dieOrSource?: Die | string,
    source?: string,
  ): D20Test<TContext> {
    return this.#addModifier(countOrModifier, dieOrSource, source, -1);
  }

  withContext<U>(context: U): D20Test<U> {
    return new D20Test<U>({ context, modifierSpecs: readModifierSpecs(this) });
  }
}

export function d20Test(): D20Test<undefined>;
export function d20Test<TContext>(context: TContext): D20Test<TContext>;
export function d20Test<TContext = undefined>(context?: TContext): D20Test<TContext> {
  return new D20Test<TContext>({ context: context as TContext, modifierSpecs: [] });
}
