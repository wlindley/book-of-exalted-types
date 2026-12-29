export {
  ALL_DAMAGE,
  DamageDefenses,
  damageDefenses,
  objectDefenses,
  type DamageAdjustmentEntry,
  type DamageDefenseEntry,
  type DamageDefenseOptions,
  type DamageDefenseScope,
  type DamageDefensesInit,
  type DamageThreshold,
} from "./damage-defenses.js";
export { DefendedDamage, type DefendedDamageComponent } from "./defended-damage.js";
export {
  HitPointDamageEffect,
  HitPoints,
  ZeroHpRule,
  hitPoints,
  type HitPointsInit,
  type HitPointsOptions,
  type ReduceMaxOptions,
} from "./hit-points.js";
export {
  BeforeDamageEvent,
  BeforeDefensesEvent,
  BeforeZeroHpEvent,
  DamageResolvedEvent,
  ZeroHpDecision,
  type DefenseInterceptor,
} from "./events.js";
export {
  DamageResolution,
  DefenseResolver,
  type DefenseSubject,
  type ResolveDamageOptions,
} from "./defense-resolver.js";
