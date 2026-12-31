import type { DamageDefenses, DefenseSubject, HitPoints } from "../defenses/index.js";
import type { Size } from "./size.js";

export interface Damageable extends DefenseSubject {
  readonly size: Size;
  readonly armorClass: number;
  readonly hitPoints: HitPoints;
  readonly damageDefenses: DamageDefenses;
}
