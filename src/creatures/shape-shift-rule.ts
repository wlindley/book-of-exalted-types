import { assertNonEmptyString, assertSafeIntegerAtLeast } from "../internal/validation.js";

export type ShapeShiftTemporaryHp = "none" | "form-max" | number;

export enum TemporaryHpChoice {
  HIGHER = "higher",
  REPLACE = "replace",
  KEEP = "keep",
}

export enum ShapeShiftProficiencyMode {
  REPLACE = "replace",
  MERGE_HIGHER = "merge-higher",
}

export enum ShapeShiftEquipmentMode {
  REPLACE = "replace",
  KEEP = "keep",
}

export interface WildShapeOptions {
  readonly temporaryHp?: number;
  readonly temporaryHpChoice?: TemporaryHpChoice;
  readonly equipmentMode?: ShapeShiftEquipmentMode;
}

export interface ShapeShiftRuleInit {
  readonly retainCreatureType?: boolean;
  readonly retainMentalAbilities?: boolean;
  readonly proficiencyMode?: ShapeShiftProficiencyMode;
  readonly equipmentMode?: ShapeShiftEquipmentMode;
  readonly temporaryHp?: ShapeShiftTemporaryHp;
  readonly temporaryHpChoice?: TemporaryHpChoice;
  readonly grantTemporaryHpOnReshift?: boolean;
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
  readonly retainMentalAbilities: boolean;
  readonly proficiencyMode: ShapeShiftProficiencyMode;
  readonly equipmentMode: ShapeShiftEquipmentMode;
  readonly temporaryHp: ShapeShiftTemporaryHp;
  readonly temporaryHpChoice: TemporaryHpChoice;
  readonly grantTemporaryHpOnReshift: boolean;
  readonly clearTemporaryOnRevert: boolean;
  readonly endsAtZeroTemporaryHp: boolean;
  readonly source?: string;

  constructor(init: ShapeShiftRuleInit = {}) {
    this.retainCreatureType = init.retainCreatureType ?? true;
    this.retainMentalAbilities = init.retainMentalAbilities ?? false;
    this.proficiencyMode = init.proficiencyMode ?? ShapeShiftProficiencyMode.REPLACE;
    this.equipmentMode = init.equipmentMode ?? ShapeShiftEquipmentMode.REPLACE;
    this.temporaryHp = normalizeTemporaryHp(init.temporaryHp);
    this.temporaryHpChoice = init.temporaryHpChoice ?? TemporaryHpChoice.HIGHER;
    this.grantTemporaryHpOnReshift = init.grantTemporaryHpOnReshift ?? true;
    this.clearTemporaryOnRevert = init.clearTemporaryOnRevert ?? false;
    this.endsAtZeroTemporaryHp = init.endsAtZeroTemporaryHp ?? false;
    if (!this.grantTemporaryHpOnReshift) {
      if (init.source === undefined) {
        throw new RangeError("grantTemporaryHpOnReshift: false requires a non-empty source");
      }
      this.source = assertNonEmptyString(init.source, "source");
    } else if (init.source !== undefined) {
      this.source = init.source;
    }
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

  static readonly SHAPECHANGE = new ShapeShiftRule({
    retainCreatureType: true,
    retainMentalAbilities: true,
    proficiencyMode: ShapeShiftProficiencyMode.MERGE_HIGHER,
    temporaryHp: "form-max",
    grantTemporaryHpOnReshift: false,
    clearTemporaryOnRevert: true,
    endsAtZeroTemporaryHp: false,
    source: "Shapechange",
  });

  static wildShape(options: WildShapeOptions = {}): ShapeShiftRule {
    return new ShapeShiftRule({
      retainCreatureType: true,
      retainMentalAbilities: true,
      proficiencyMode: ShapeShiftProficiencyMode.MERGE_HIGHER,
      equipmentMode: options.equipmentMode ?? ShapeShiftEquipmentMode.REPLACE,
      temporaryHp: options.temporaryHp ?? "none",
      temporaryHpChoice: options.temporaryHpChoice ?? TemporaryHpChoice.HIGHER,
      clearTemporaryOnRevert: false,
      endsAtZeroTemporaryHp: false,
      source: "Wild Shape",
    });
  }
}
