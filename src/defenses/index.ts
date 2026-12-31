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
  DamageResolution,
  DamageResolvedEvent,
  HealResolution,
  HealResolvedEvent,
  KnockOutZeroHpDecision,
  LeaveAtZeroHpDecision,
  TemporaryHpResolution,
  TemporaryHpResolvedEvent,
  type DefenseInterceptor,
  type TemporaryHpDecision,
  type ZeroHpDecision,
} from "./events.js";
export {
  DefenseResolver,
  type DefenseSubject,
  type ResolveDamageOptions,
  type ResolveHealOptions,
  type ResolveTemporaryHpOptions,
} from "./defense-resolver.js";
