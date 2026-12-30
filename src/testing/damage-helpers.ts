import { dice } from "../dice/index.js";
import { damage, type DamageResult, type DamageType } from "../damage/index.js";
import { sequenceRng } from "./sequence-rng.js";

export function flatDamage(amount: number, type: DamageType): DamageResult {
  return damage(dice().plus(amount), type).roll(sequenceRng([]));
}
