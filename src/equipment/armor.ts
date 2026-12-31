import { Ability, type AbilityScores } from "../abilities/index.js";
import { normalizeName } from "../internal/normalize.js";
import { assertNonNegativeFinite, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { assertNonEmptyString, validateOptionalCostCp } from "./validation.js";

export enum ArmorCategory {
  LIGHT = "light",
  MEDIUM = "medium",
  HEAVY = "heavy",
}

export const ALL_ARMOR_CATEGORIES = Object.freeze([
  ArmorCategory.LIGHT,
  ArmorCategory.MEDIUM,
  ArmorCategory.HEAVY,
] as const);

export interface ArmorInit {
  readonly id: string;
  readonly baseId?: string;
  readonly name: string;
  readonly category: ArmorCategory;
  readonly baseAc: number;
  readonly maxDexBonus?: number;
  readonly strengthRequirement?: number;
  readonly stealthDisadvantage?: boolean;
  readonly weightLb: number;
  readonly costCp?: number;
}

const DEFAULT_MEDIUM_MAX_DEX = 2;
const STRENGTH_PENALTY_FEET = 10;

function resolveMaxDexBonus(category: ArmorCategory, maxDexBonus: number | undefined): number | undefined {
  if (category !== ArmorCategory.MEDIUM) {
    if (maxDexBonus !== undefined) {
      throw new RangeError("maxDexBonus is only valid for medium armor");
    }
    return undefined;
  }
  if (maxDexBonus === undefined) return DEFAULT_MEDIUM_MAX_DEX;
  assertSafeIntegerAtLeast(maxDexBonus, 0, "maxDexBonus");
  return maxDexBonus + 0;
}

export class Armor {
  readonly id: string;
  readonly baseId: string;
  readonly name: string;
  readonly category: ArmorCategory;
  readonly baseAc: number;
  readonly maxDexBonus?: number;
  readonly strengthRequirement?: number;
  readonly stealthDisadvantage: boolean;
  readonly weightLb: number;
  readonly costCp?: number;

  constructor(init: ArmorInit) {
    this.id = normalizeName(init.id, "Armor id");
    this.baseId = init.baseId !== undefined ? normalizeName(init.baseId, "Armor baseId") : this.id;
    this.name = assertNonEmptyString(init.name, "Armor name");
    this.category = init.category;
    assertSafeIntegerAtLeast(init.baseAc, 0, "baseAc");
    this.baseAc = init.baseAc + 0;
    const maxDex = resolveMaxDexBonus(init.category, init.maxDexBonus);
    if (maxDex !== undefined) this.maxDexBonus = maxDex;
    if (init.strengthRequirement !== undefined) {
      assertSafeIntegerAtLeast(init.strengthRequirement, 0, "strengthRequirement");
      this.strengthRequirement = init.strengthRequirement + 0;
    }
    this.stealthDisadvantage = init.stealthDisadvantage ?? false;
    this.weightLb = assertNonNegativeFinite(init.weightLb, "weightLb");
    const cost = validateOptionalCostCp(init.costCp);
    if (cost !== undefined) this.costCp = cost;
    Object.freeze(this);
  }

  speedPenaltyFor(abilities: AbilityScores): number {
    if (this.strengthRequirement === undefined) return 0;
    return abilities.value(Ability.STR) < this.strengthRequirement ? STRENGTH_PENALTY_FEET : 0;
  }

  static readonly PADDED = new Armor({
    id: "padded-armor",
    name: "Padded Armor",
    category: ArmorCategory.LIGHT,
    baseAc: 11,
    stealthDisadvantage: true,
    weightLb: 8,
    costCp: 500,
  });

  static readonly LEATHER = new Armor({
    id: "leather-armor",
    name: "Leather Armor",
    category: ArmorCategory.LIGHT,
    baseAc: 11,
    weightLb: 10,
    costCp: 1000,
  });

  static readonly STUDDED_LEATHER = new Armor({
    id: "studded-leather-armor",
    name: "Studded Leather Armor",
    category: ArmorCategory.LIGHT,
    baseAc: 12,
    weightLb: 13,
    costCp: 4500,
  });

  static readonly HIDE = new Armor({
    id: "hide-armor",
    name: "Hide Armor",
    category: ArmorCategory.MEDIUM,
    baseAc: 12,
    weightLb: 12,
    costCp: 1000,
  });

  static readonly CHAIN_SHIRT = new Armor({
    id: "chain-shirt",
    name: "Chain Shirt",
    category: ArmorCategory.MEDIUM,
    baseAc: 13,
    weightLb: 20,
    costCp: 5000,
  });

  static readonly SCALE_MAIL = new Armor({
    id: "scale-mail",
    name: "Scale Mail",
    category: ArmorCategory.MEDIUM,
    baseAc: 14,
    stealthDisadvantage: true,
    weightLb: 45,
    costCp: 5000,
  });

  static readonly BREASTPLATE = new Armor({
    id: "breastplate",
    name: "Breastplate",
    category: ArmorCategory.MEDIUM,
    baseAc: 14,
    weightLb: 20,
    costCp: 40000,
  });

  static readonly HALF_PLATE = new Armor({
    id: "half-plate-armor",
    name: "Half Plate Armor",
    category: ArmorCategory.MEDIUM,
    baseAc: 15,
    stealthDisadvantage: true,
    weightLb: 40,
    costCp: 75000,
  });

  static readonly RING_MAIL = new Armor({
    id: "ring-mail",
    name: "Ring Mail",
    category: ArmorCategory.HEAVY,
    baseAc: 14,
    stealthDisadvantage: true,
    weightLb: 40,
    costCp: 3000,
  });

  static readonly CHAIN_MAIL = new Armor({
    id: "chain-mail",
    name: "Chain Mail",
    category: ArmorCategory.HEAVY,
    baseAc: 16,
    strengthRequirement: 13,
    stealthDisadvantage: true,
    weightLb: 55,
    costCp: 7500,
  });

  static readonly SPLINT = new Armor({
    id: "splint-armor",
    name: "Splint Armor",
    category: ArmorCategory.HEAVY,
    baseAc: 17,
    strengthRequirement: 15,
    stealthDisadvantage: true,
    weightLb: 60,
    costCp: 20000,
  });

  static readonly PLATE = new Armor({
    id: "plate-armor",
    name: "Plate Armor",
    category: ArmorCategory.HEAVY,
    baseAc: 18,
    strengthRequirement: 15,
    stealthDisadvantage: true,
    weightLb: 65,
    costCp: 150000,
  });

  static readonly SRD_ALL: readonly Armor[] = Object.freeze([
    Armor.PADDED,
    Armor.LEATHER,
    Armor.STUDDED_LEATHER,
    Armor.HIDE,
    Armor.CHAIN_SHIRT,
    Armor.SCALE_MAIL,
    Armor.BREASTPLATE,
    Armor.HALF_PLATE,
    Armor.RING_MAIL,
    Armor.CHAIN_MAIL,
    Armor.SPLINT,
    Armor.PLATE,
  ]);
}
