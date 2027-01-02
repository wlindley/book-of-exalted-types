import type { ArmorClassFormula } from "../equipment/index.js";
import { ActiveEffectBase, ActiveEffectKind, type ActiveEffectMetadataInit } from "./active-effect-base.js";
import { freezeFormula } from "./loadout.js";

export interface AcFormulaEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.AC_FORMULA;
  readonly formula: ArmorClassFormula;
}

function sameFormula(a: ArmorClassFormula, b: ArmorClassFormula): boolean {
  return (
    a.base === b.base &&
    a.label === b.label &&
    a.maxDexBonus === b.maxDexBonus &&
    a.requiresUnarmored === b.requiresUnarmored &&
    a.allowsShield === b.allowsShield &&
    a.abilities.length === b.abilities.length &&
    a.abilities.every((ability, index) => ability === b.abilities[index])
  );
}

export class AcFormulaEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.AC_FORMULA;
  readonly formula: ArmorClassFormula;

  constructor(init: AcFormulaEffectInit) {
    super(init);
    this.formula = freezeFormula(init.formula);
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new AcFormulaEffect({ ...metadata, formula: this.formula }) as this;
  }

  override equals(other: ActiveEffectBase): boolean {
    return other instanceof AcFormulaEffect && sameFormula(this.formula, other.formula) && this.sameMetadata(other);
  }
}

export function acFormula(formula: ArmorClassFormula): AcFormulaEffect {
  return new AcFormulaEffect({ formula });
}
