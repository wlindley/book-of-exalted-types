import { RollResult } from "../dice/index.js";
import { assertArray, assertObject } from "../internal/validation.js";
import {
  dedupeTags,
  matchesTagFilter,
  type DamageTag,
  type TaggedFilter,
} from "./damage-tag.js";
import { damageType, type DamageType } from "./damage-type.js";

export interface DamageComponentResult {
  readonly type: DamageType;
  readonly tags: readonly DamageTag[];
  readonly roll: RollResult;
}

export interface DamageReductionResult {
  readonly roll: RollResult;
}

export type DamageResultFilter = TaggedFilter<DamageComponentResult>;

function assertRollResult(roll: unknown): asserts roll is RollResult {
  if (!(roll instanceof RollResult)) {
    throw new TypeError("roll must be a RollResult");
  }
}

function freezeComponent(component: DamageComponentResult): DamageComponentResult {
  assertObject(component, "component");
  assertRollResult(component.roll);
  return Object.freeze({
    type: damageType(component.type),
    tags: dedupeTags(component.tags),
    roll: component.roll,
  });
}

function freezeReduction(reduction: DamageReductionResult): DamageReductionResult {
  assertObject(reduction, "reduction");
  assertRollResult(reduction.roll);
  return Object.freeze({
    roll: reduction.roll,
  });
}

export class DamageResult {
  readonly components: readonly DamageComponentResult[];
  readonly reductions: readonly DamageReductionResult[];

  constructor(
    components: readonly DamageComponentResult[] = [],
    reductions: readonly DamageReductionResult[] = [],
  ) {
    assertArray(components, "components");
    assertArray(reductions, "reductions");
    this.components = Object.freeze(Array.from(components, freezeComponent));
    this.reductions = Object.freeze(Array.from(reductions, freezeReduction));
    Object.freeze(this);
  }

  get byType(): ReadonlyMap<DamageType, number> {
    const totals = new Map<DamageType, number>();
    for (const component of this.components) {
      totals.set(
        component.type,
        (totals.get(component.type) ?? 0) + component.roll.total,
      );
    }
    for (const [type, value] of totals) {
      totals.set(type, Math.max(0, value));
    }
    return totals;
  }

  totalOf(type: DamageType): number {
    return this.byType.get(type) ?? 0;
  }

  get reductionTotal(): number {
    let sum = 0;
    for (const reduction of this.reductions) {
      sum += reduction.roll.total;
    }
    return Math.max(0, sum);
  }

  get total(): number {
    let componentSum = 0;
    for (const amount of this.byType.values()) {
      componentSum += amount;
    }
    return Math.max(0, componentSum - this.reductionTotal);
  }

  filter(filter: DamageResultFilter): DamageResult {
    const matched = this.components.filter((component) =>
      matchesTagFilter(component, filter),
    );
    if (matched.length === this.components.length && this.reductions.length === 0) {
      return this;
    }
    return new DamageResult(matched);
  }
}
