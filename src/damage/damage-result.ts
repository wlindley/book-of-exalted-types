import type { RollResult } from "../dice/index.js";
import type { DamageTag } from "./damage-tag.js";
import type { DamageType } from "./damage-type.js";

export interface DamageComponentResult {
  readonly type: DamageType;
  readonly tags: readonly DamageTag[];
  readonly roll: RollResult;
}

export interface DamageReductionResult {
  readonly roll: RollResult;
}

export type DamageResultFilter =
  | DamageTag
  | ((component: DamageComponentResult) => boolean);

export function dedupeTags(tags: readonly DamageTag[]): readonly DamageTag[] {
  return Object.freeze([...new Set(tags)]);
}

function freezeComponent(component: DamageComponentResult): DamageComponentResult {
  return Object.freeze({
    type: component.type,
    tags: dedupeTags(component.tags),
    roll: component.roll,
  });
}

function freezeReduction(reduction: DamageReductionResult): DamageReductionResult {
  return Object.freeze({
    roll: reduction.roll,
  });
}

function matchesFilter(
  component: DamageComponentResult,
  filter: DamageResultFilter,
): boolean {
  if (typeof filter === "function") {
    return filter(component);
  }
  return component.tags.includes(filter);
}

export class DamageResult {
  readonly components: readonly DamageComponentResult[];
  readonly reductions: readonly DamageReductionResult[];

  constructor(
    components: readonly DamageComponentResult[],
    reductions: readonly DamageReductionResult[] = [],
  ) {
    this.components = Object.freeze(components.map(freezeComponent));
    this.reductions = Object.freeze(reductions.map(freezeReduction));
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
      matchesFilter(component, filter),
    );
    if (matched.length === this.components.length && this.reductions.length === 0) {
      return this;
    }
    return new DamageResult(matched);
  }
}
