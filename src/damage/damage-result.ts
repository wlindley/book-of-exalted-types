import type { RollResult } from "../dice/index.js";
import type { DamageTag } from "./damage-tag.js";
import type { DamageType } from "./damage-type.js";

export interface DamageComponentResult {
  readonly type: DamageType;
  readonly tags: readonly DamageTag[];
  readonly roll: RollResult;
}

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

export class DamageResult {
  readonly components: readonly DamageComponentResult[];

  constructor(components: readonly DamageComponentResult[]) {
    this.components = Object.freeze(components.map(freezeComponent));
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

  get total(): number {
    let componentSum = 0;
    for (const amount of this.byType.values()) {
      componentSum += amount;
    }
    return componentSum;
  }
}
