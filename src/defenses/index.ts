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
  BeforeHealEvent,
  BeforeTemporaryHpEvent,
  BeforeZeroHpEvent,
  DamageResolvedEvent,
  HealResolvedEvent,
  TemporaryHpResolvedEvent,
  ZeroHpDecision,
  type DefenseInterceptor,
  type TemporaryHpDecision,
} from "./events.js";
export {
  DamageResolution,
  DefenseResolver,
  HealResolution,
  TemporaryHpResolution,
  type DefenseSubject,
  type ResolveDamageOptions,
  type ResolveHealOptions,
  type ResolveTemporaryHpOptions,
} from "./defense-resolver.js";
