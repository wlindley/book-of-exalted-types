import type { D20Test, FlatModifierSpec } from "../d20-test/index.js";
import { assertSafeInteger } from "../internal/validation.js";
import {
  AbilityCheckProfile,
  AnySkillCheck,
  type AbilityCheck,
  type AbilityCheckContext,
  type AbilityCheckSubject,
  type RawAbilityCheck,
  type SkillCheck,
} from "../skills/index.js";
import type { ConditionSubject } from "./conditions.js";
import {
  applyConditionsToD20Test,
  type AppliedD20Conditions,
} from "./d20-interceptor.js";

export interface ConditionAbilityCheckSnapshot {
  readonly actor?: ConditionSubject;
  readonly target?: ConditionSubject;
  readonly visibleOriginIds?: readonly string[];
}

function toProfile(subject: AbilityCheckSubject): AbilityCheckProfile {
  return subject instanceof AbilityCheckProfile ? subject : new AbilityCheckProfile(subject);
}

function evaluateSingle(
  profile: AbilityCheckProfile,
  check: RawAbilityCheck | SkillCheck,
  snapshot: ConditionAbilityCheckSnapshot,
): AppliedD20Conditions<AbilityCheckContext> {
  const base = profile.d20Test(check);
  return applyConditionsToD20Test(base, {
    test: base.context,
    ...(snapshot.actor !== undefined ? { actor: snapshot.actor } : {}),
    ...(snapshot.target !== undefined ? { target: snapshot.target } : {}),
    ...(snapshot.visibleOriginIds !== undefined ? { visibleOriginIds: snapshot.visibleOriginIds } : {}),
  });
}

function flatBonusOf(test: D20Test<AbilityCheckContext>): bigint {
  let total = 0n;
  for (const mod of test.modifiers) {
    total += BigInt((mod as FlatModifierSpec).value);
  }
  return total;
}

function dieWeight(face: number, test: D20Test<AbilityCheckContext>): number {
  if (test.hasAdvantage) return 2 * face - 1;
  if (test.hasDisadvantage) return 41 - 2 * face;
  return 20;
}

function expectedValue400(test: D20Test<AbilityCheckContext>): bigint {
  const floor = test.floor !== undefined ? test.floor.minValue : 1;
  let dieSum = 0;
  for (let face = 1; face <= 20; face++) {
    dieSum += dieWeight(face, test) * Math.max(face, floor);
  }
  return 400n * flatBonusOf(test) + BigInt(dieSum);
}

function finalizeSingle(applied: AppliedD20Conditions<AbilityCheckContext>): D20Test<AbilityCheckContext> {
  return applied.autoFailSource !== undefined
    ? applied.test.withForcedOutcome(false, applied.autoFailSource)
    : applied.test;
}

function selectBestCandidate(
  profile: AbilityCheckProfile,
  checks: readonly SkillCheck[],
  snapshot: ConditionAbilityCheckSnapshot,
): D20Test<AbilityCheckContext> {
  const evaluated = checks.map((entry) => evaluateSingle(profile, entry, snapshot));
  const viable = evaluated.filter((entry) => entry.autoFailSource === undefined);
  if (viable.length === 0) return finalizeSingle(evaluated[0]!);
  let best = viable[0]!.test;
  let bestValue = expectedValue400(best);
  for (let i = 1; i < viable.length; i++) {
    const candidate = viable[i]!.test;
    const value = expectedValue400(candidate);
    if (value > bestValue) {
      best = candidate;
      bestValue = value;
    }
  }
  return best;
}

function passiveFromApplied(applied: AppliedD20Conditions<AbilityCheckContext>): number | undefined {
  if (applied.autoFailSource !== undefined) return undefined;
  const { test } = applied;
  const adjustment = test.hasAdvantage ? 5 : test.hasDisadvantage ? -5 : 0;
  const base = 10 + adjustment;
  const clamped = test.floor !== undefined ? Math.max(test.floor.minValue, base) : base;
  const score = Number(BigInt(clamped) + flatBonusOf(test));
  assertSafeInteger(score, "passive score");
  return score;
}

export function abilityCheckWithConditions(
  subject: AbilityCheckSubject,
  check: AbilityCheck,
  snapshot: ConditionAbilityCheckSnapshot,
): D20Test<AbilityCheckContext> {
  const profile = toProfile(subject);
  return check instanceof AnySkillCheck
    ? selectBestCandidate(profile, check.checks, snapshot)
    : finalizeSingle(evaluateSingle(profile, check, snapshot));
}

export function passiveScoreWithConditions(
  subject: AbilityCheckSubject,
  check: AbilityCheck,
  snapshot: ConditionAbilityCheckSnapshot,
): number | undefined {
  const profile = toProfile(subject);
  if (!(check instanceof AnySkillCheck)) {
    return passiveFromApplied(evaluateSingle(profile, check, snapshot));
  }
  let best: number | undefined;
  for (const candidate of check.checks) {
    const score = passiveFromApplied(evaluateSingle(profile, candidate, snapshot));
    if (score !== undefined && (best === undefined || score > best)) {
      best = score;
    }
  }
  return best;
}
