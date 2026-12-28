import { DicePool, dice, type RandomGenerator } from "../dice/index.js";
import {
  assertArray,
  assertObject,
  assertSafeIntegerAtLeast,
} from "../internal/validation.js";
import {
  dedupeTags,
  matchesTagFilter,
  type DamageTag,
  type TaggedFilter,
} from "./damage-tag.js";
import { damageType, type DamageType } from "./damage-type.js";
import {
  createDamageResult,
  type DamageComponentResult,
  type DamageReductionResult,
  type DamageResult,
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

export type DamageComponentFilter = TaggedFilter<DamageComponent>;

function assertDicePool(pool: unknown): asserts pool is DicePool {
  if (!(pool instanceof DicePool)) {
    throw new TypeError("pool must be a DicePool");
  }
}

function resolveOptionTags(options: DamageComponentOptions | undefined): readonly DamageTag[] {
  if (options === undefined) {
    return [];
  }
  assertObject(options, "options");
  return options.tags !== undefined ? options.tags : [];
}

function freezeComponent(component: DamageComponent): DamageComponent {
  assertObject(component, "component");
  assertDicePool(component.pool);
  return Object.freeze({
    pool: component.pool,
    type: damageType(component.type),
    tags: dedupeTags(component.tags),
  });
}

function freezeReduction(reduction: DamageReduction): DamageReduction {
  assertObject(reduction, "reduction");
  assertDicePool(reduction.pool);
  return Object.freeze({ pool: reduction.pool });
}

export class DamagePool {
  readonly components: readonly DamageComponent[];
  readonly reductions: readonly DamageReduction[];

  constructor(
    components: readonly DamageComponent[] = [],
    reductions: readonly DamageReduction[] = [],
  ) {
    assertArray(components, "components");
    assertArray(reductions, "reductions");
    this.components = Object.freeze(Array.from(components, freezeComponent));
    this.reductions = Object.freeze(Array.from(reductions, freezeReduction));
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
    assertDicePool(poolOrOther);
    const tags = resolveOptionTags(options);
    return new DamagePool(
      [...this.components, { pool: poolOrOther, type: type as DamageType, tags }],
      this.reductions,
    );
  }

  minus(reduction: DicePool | number): DamagePool {
    if (typeof reduction === "number") {
      assertSafeIntegerAtLeast(reduction, 0, "reduction");
      if (reduction === 0) {
        return this;
      }
      return new DamagePool(this.components, [
        ...this.reductions,
        { pool: dice().plus(reduction) },
      ]);
    }
    assertDicePool(reduction);
    return new DamagePool(this.components, [...this.reductions, { pool: reduction }]);
  }

  doubleDice(filter?: DamageComponentFilter): DamagePool {
    let changed = false;
    const components = this.components.map((component) => {
      if (filter !== undefined && !matchesTagFilter(component, filter)) {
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
    return createDamageResult(components, reductions);
  }
}

const EMPTY_DAMAGE_POOL = new DamagePool();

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
  if (pool === undefined && type === undefined && options === undefined) {
    return EMPTY_DAMAGE_POOL;
  }
  return EMPTY_DAMAGE_POOL.plus(pool as DicePool, type as DamageType, options);
}
