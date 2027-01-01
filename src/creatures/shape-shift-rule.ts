import { assertSafeIntegerAtLeast } from "../internal/validation.js";

export type ShapeShiftTemporaryHp = "none" | "form-max" | number;

export enum TemporaryHpChoice {
  HIGHER = "higher",
  REPLACE = "replace",
  KEEP = "keep",
}

export interface ShapeShiftRuleInit {
  readonly retainCreatureType?: boolean;
  readonly temporaryHp?: ShapeShiftTemporaryHp;
  readonly temporaryHpChoice?: TemporaryHpChoice;
  readonly clearTemporaryOnRevert?: boolean;
  readonly endsAtZeroTemporaryHp?: boolean;
  readonly source?: string;
}

function normalizeTemporaryHp(value: ShapeShiftTemporaryHp | undefined): ShapeShiftTemporaryHp {
  if (value === undefined) return "none";
  if (typeof value !== "number") return value;
  assertSafeIntegerAtLeast(value, 0, "temporaryHp");
  return value + 0;
}

export class ShapeShiftRule {
  readonly retainCreatureType: boolean;
  readonly temporaryHp: ShapeShiftTemporaryHp;
  readonly temporaryHpChoice: TemporaryHpChoice;
  readonly clearTemporaryOnRevert: boolean;
  readonly endsAtZeroTemporaryHp: boolean;
  readonly source?: string;

  constructor(init: ShapeShiftRuleInit = {}) {
    this.retainCreatureType = init.retainCreatureType ?? true;
    this.temporaryHp = normalizeTemporaryHp(init.temporaryHp);
    this.temporaryHpChoice = init.temporaryHpChoice ?? TemporaryHpChoice.HIGHER;
    this.clearTemporaryOnRevert = init.clearTemporaryOnRevert ?? false;
    this.endsAtZeroTemporaryHp = init.endsAtZeroTemporaryHp ?? false;
    if (init.source !== undefined) this.source = init.source;
    Object.freeze(this);
  }

  static readonly POLYMORPH = new ShapeShiftRule({
    retainCreatureType: true,
    temporaryHp: "form-max",
    clearTemporaryOnRevert: true,
    endsAtZeroTemporaryHp: true,
    source: "Polymorph",
  });

  static readonly TRUE_POLYMORPH = new ShapeShiftRule({
    retainCreatureType: false,
    temporaryHp: "form-max",
    clearTemporaryOnRevert: true,
    endsAtZeroTemporaryHp: false,
    source: "True Polymorph",
  });
}
