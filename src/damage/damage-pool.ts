import { dice, type DicePool, type RandomGenerator } from "../dice/index.js";
import type { DamageTag } from "./damage-tag.js";
import type { DamageType } from "./damage-type.js";
import {
  DamageResult,
  dedupeTags,
  type DamageComponentResult,
  type DamageReductionResult,
} from "./damage-result.js";

export interface DamageComponent {
  readonly pool: DicePool;
  readonly type: DamageType;
  readonly tags: readonly DamageTag[];
}

export interface DamageComponentOptions {
  readonly tags?: readonly DamageTag[];
}

export interface DamageReduction {
  readonly pool: DicePool;
}

export type DamageComponentFilter =
  | DamageTag
  | ((component: DamageComponent) => boolean);

function assertNonNegativeSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer, received ${value}`);
  }
}

function freezeComponent(component: DamageComponent): DamageComponent {
  return Object.freeze({
    pool: component.pool,
    type: component.type,
    tags: dedupeTags(component.tags),
  });
}

function freezeReduction(reduction: DamageReduction): DamageReduction {
  return Object.freeze({ pool: reduction.pool });
}

function matchesComponentFilter(
  component: DamageComponent,
  filter: DamageComponentFilter,
): boolean {
  if (typeof filter === "function") {
    return filter(component);
  }
  return component.tags.includes(filter);
}

export class DamagePool {
  readonly components: readonly DamageComponent[];
  readonly reductions: readonly DamageReduction[];

  constructor(
    components: readonly DamageComponent[] = [],
    reductions: readonly DamageReduction[] = [],
  ) {
    this.components = Object.freeze(components.map(freezeComponent));
    this.reductions = Object.freeze(reductions.map(freezeReduction));
    Object.freeze(this);
  }

  plus(other: DamagePool): DamagePool;
  plus(pool: DicePool, type: DamageType, options?: DamageComponentOptions): DamagePool;
  plus(
    poolOrOther: DamagePool | DicePool,
    type?: DamageType,
    options?: DamageComponentOptions,
  ): DamagePool {
    if (poolOrOther instanceof DamagePool) {
      if (
        poolOrOther.components.length === 0 &&
        poolOrOther.reductions.length === 0
      ) {
        return this;
      }
      return new DamagePool(
        [...this.components, ...poolOrOther.components],
        [...this.reductions, ...poolOrOther.reductions],
      );
    }
    return new DamagePool(
      [
        ...this.components,
        { pool: poolOrOther, type: type as DamageType, tags: options?.tags ?? [] },
      ],
      this.reductions,
    );
  }

  reduce(reduction: DicePool | number): DamagePool {
    if (typeof reduction === "number") {
      assertNonNegativeSafeInteger(reduction, "reduction");
      if (reduction === 0) {
        return this;
      }
      return new DamagePool(this.components, [
        ...this.reductions,
        { pool: dice().plus(reduction) },
      ]);
    }
    return new DamagePool(this.components, [...this.reductions, { pool: reduction }]);
  }

  doubleDice(filter?: DamageComponentFilter): DamagePool {
    let changed = false;
    const components = this.components.map((component) => {
      if (filter !== undefined && !matchesComponentFilter(component, filter)) {
        return component;
      }
      const doubled = component.pool.doubleDice();
      if (doubled === component.pool) {
        return component;
      }
      changed = true;
      return { pool: doubled, type: component.type, tags: component.tags };
    });
    if (!changed) {
      return this;
    }
    return new DamagePool(components, this.reductions);
  }

  roll(rng?: RandomGenerator): DamageResult {
    const components: DamageComponentResult[] = this.components.map((component) => ({
      type: component.type,
      tags: component.tags,
      roll: component.pool.roll(rng),
    }));
    const reductions: DamageReductionResult[] = this.reductions.map((reduction) => ({
      roll: reduction.pool.roll(rng),
    }));
    return new DamageResult(components, reductions);
  }
}

export function damage(): DamagePool;
export function damage(
  pool: DicePool,
  type: DamageType,
  options?: DamageComponentOptions,
): DamagePool;
export function damage(
  pool?: DicePool,
  type?: DamageType,
  options?: DamageComponentOptions,
): DamagePool {
  const empty = new DamagePool();
  if (pool !== undefined && type !== undefined) {
    return empty.plus(pool, type, options);
  }
  return empty;
}
