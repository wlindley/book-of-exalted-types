import { normalizeName } from "../internal/normalize.js";
import { assertNonEmptyString, assertNonNegativeFinite, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { validateOptionalCostCp } from "./validation.js";

export interface ShieldInit {
  readonly id: string;
  readonly name: string;
  readonly acBonus: number;
  readonly weightLb: number;
  readonly costCp?: number;
}

export class Shield {
  readonly id: string;
  readonly name: string;
  readonly acBonus: number;
  readonly weightLb: number;
  readonly costCp?: number;

  constructor(init: ShieldInit) {
    this.id = normalizeName(init.id, "Shield id");
    this.name = assertNonEmptyString(init.name, "Shield name");
    assertSafeIntegerAtLeast(init.acBonus, 1, "acBonus");
    this.acBonus = init.acBonus;
    this.weightLb = assertNonNegativeFinite(init.weightLb, "weightLb");
    const cost = validateOptionalCostCp(init.costCp);
    if (cost !== undefined) this.costCp = cost;
    Object.freeze(this);
  }

  static readonly STANDARD = new Shield({
    id: "shield",
    name: "Shield",
    acBonus: 2,
    weightLb: 6,
    costCp: 1000,
  });

  static readonly SRD_ALL: readonly Shield[] = Object.freeze([Shield.STANDARD]);
}
