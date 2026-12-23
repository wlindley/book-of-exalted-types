import type { DicePool, RandomGenerator } from "../dice/index.js";
import type { DamageTag } from "./damage-tag.js";
import type { DamageType } from "./damage-type.js";
import {
  DamageResult,
  dedupeTags,
  type DamageComponentResult,
} from "./damage-result.js";

export interface DamageComponent {
  readonly pool: DicePool;
  readonly type: DamageType;
  readonly tags: readonly DamageTag[];
}

export interface DamageComponentOptions {
  readonly tags?: readonly DamageTag[];
}

function freezeComponent(component: DamageComponent): DamageComponent {
  return Object.freeze({
    pool: component.pool,
    type: component.type,
    tags: dedupeTags(component.tags),
  });
}

export class DamagePool {
  readonly components: readonly DamageComponent[];

  constructor(components: readonly DamageComponent[] = []) {
    this.components = Object.freeze(components.map(freezeComponent));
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
      if (poolOrOther.components.length === 0) {
        return this;
      }
      return new DamagePool([...this.components, ...poolOrOther.components]);
    }
    return new DamagePool([
      ...this.components,
      { pool: poolOrOther, type: type as DamageType, tags: options?.tags ?? [] },
    ]);
  }

  roll(rng?: RandomGenerator): DamageResult {
    const components: DamageComponentResult[] = this.components.map((component) => ({
      type: component.type,
      tags: component.tags,
      roll: component.pool.roll(rng),
    }));
    return new DamageResult(components);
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
