import {
  advanceTimedTime, advanceTimedTurn, endTimedConcentration, finishTimedRest,
  type RestType, type TimeDurationSpec, type TurnPhase,
} from "../duration/index.js";
import type { ArmorClassBonus } from "../equipment/index.js";
import { toArray } from "../internal/normalize.js";
import { assertNonEmptyString, assertSafeInteger } from "../internal/validation.js";
import { ActiveEffectBase, ActiveEffectKind } from "./active-effect-base.js";
import {
  AcBonusEffect, CustomActiveEffect, HiddenEffect,
  type AcBonusEffectInit, type ActiveEffect, type CustomActiveEffectInit, type HiddenEffectInit,
} from "./active-effect.js";
import { D20ModifierEffect, type D20ModifierEffectInit } from "./d20-effect.js";
import {
  FlatSpeedModifierEffect, MultiplySpeedModifierEffect, SpeedModifierMode, ZeroSpeedModifierEffect,
  type FlatSpeedModifierEffectInit, type MultiplySpeedModifierEffectInit, type ZeroSpeedModifierEffectInit,
} from "./speed-effect.js";

export type ActiveEffectSnapshot =
  | (AcBonusEffectInit & { readonly kind: ActiveEffectKind.AC_BONUS })
  | (FlatSpeedModifierEffectInit & { readonly kind: ActiveEffectKind.SPEED_MODIFIER; readonly mode: SpeedModifierMode.FLAT })
  | (MultiplySpeedModifierEffectInit & { readonly kind: ActiveEffectKind.SPEED_MODIFIER; readonly mode: SpeedModifierMode.MULTIPLY })
  | (ZeroSpeedModifierEffectInit & { readonly kind: ActiveEffectKind.SPEED_MODIFIER; readonly mode: SpeedModifierMode.SET_ZERO })
  | (D20ModifierEffectInit & { readonly kind: ActiveEffectKind.D20_MODIFIER })
  | (HiddenEffectInit & { readonly kind: ActiveEffectKind.HIDDEN })
  | (CustomActiveEffectInit & { readonly kind: ActiveEffectKind.CUSTOM });

export type ActiveEffectInput = ActiveEffect | ActiveEffectSnapshot;

export interface ActiveEffectsInit {
  readonly entries?: readonly ActiveEffectInput[];
}

export interface ActiveEffectFilter {
  readonly kind?: ActiveEffectKind;
  readonly source?: string;
  readonly originId?: string;
}

export function normalizeActiveEffect(input: ActiveEffectInput): ActiveEffect {
  if (input instanceof ActiveEffectBase) return input;
  switch (input.kind) {
    case ActiveEffectKind.AC_BONUS: return new AcBonusEffect(input);
    case ActiveEffectKind.SPEED_MODIFIER:
      switch (input.mode) {
        case SpeedModifierMode.FLAT: return new FlatSpeedModifierEffect(input);
        case SpeedModifierMode.MULTIPLY: return new MultiplySpeedModifierEffect(input);
        case SpeedModifierMode.SET_ZERO: return new ZeroSpeedModifierEffect(input);
      }
    case ActiveEffectKind.D20_MODIFIER: return new D20ModifierEffect(input);
    case ActiveEffectKind.HIDDEN: return new HiddenEffect(input);
    case ActiveEffectKind.CUSTOM: return new CustomActiveEffect(input);
  }
}

function mergeEntries(existing: readonly ActiveEffect[], incoming: readonly ActiveEffectInput[]): readonly ActiveEffect[] {
  let next: ActiveEffect[] | undefined;
  for (const raw of incoming) {
    const entry = normalizeActiveEffect(raw);
    const list = next ?? existing;
    if (entry.id !== undefined) {
      const index = list.findIndex((item) => item.id === entry.id);
      if (index === -1) {
        next ??= [...existing];
        next.push(entry);
      } else if (!list[index]!.equals(entry)) {
        next ??= [...existing];
        next[index] = entry;
      }
    } else if (!list.some((item) => item.equals(entry))) {
      next ??= [...existing];
      next.push(entry);
    }
  }
  return next !== undefined ? Object.freeze(next) : existing;
}

function normalizeFilter(filter: ActiveEffectFilter): ActiveEffectFilter {
  const normalized: ActiveEffectFilter = {
    ...(filter.kind !== undefined ? { kind: filter.kind } : {}),
    ...(filter.source !== undefined ? { source: assertNonEmptyString(filter.source, "source") } : {}),
    ...(filter.originId !== undefined ? { originId: assertNonEmptyString(filter.originId, "originId") } : {}),
  };
  if (normalized.kind === undefined && normalized.source === undefined && normalized.originId === undefined) {
    throw new RangeError("ActiveEffectFilter must specify at least one criterion");
  }
  return normalized;
}

function matchesFilter(entry: ActiveEffect, filter: ActiveEffectFilter): boolean {
  if (filter.kind !== undefined && entry.kind !== filter.kind) return false;
  if (filter.source !== undefined && entry.source !== filter.source) return false;
  if (filter.originId !== undefined && entry.originId !== filter.originId) return false;
  return true;
}

const EMPTY_ENTRIES: readonly ActiveEffect[] = Object.freeze([]);

export class ActiveEffects {
  readonly entries: readonly ActiveEffect[];

  constructor(init: ActiveEffectsInit) {
    this.entries = mergeEntries(EMPTY_ENTRIES, init.entries ?? EMPTY_ENTRIES);
    Object.freeze(this);
  }

  get acBonuses(): readonly ArmorClassBonus[] {
    const bonuses: ArmorClassBonus[] = [];
    for (const entry of this.entries) {
      if (entry.kind === ActiveEffectKind.AC_BONUS) {
        bonuses.push(Object.freeze(entry.source !== undefined ? { value: entry.value, source: entry.source } : { value: entry.value }));
      }
    }
    return Object.freeze(bonuses);
  }

  get acBonus(): number {
    let total = 0n;
    for (const entry of this.entries) {
      if (entry.kind === ActiveEffectKind.AC_BONUS) total += BigInt(entry.value);
    }
    const result = Number(total);
    assertSafeInteger(result, "acBonus");
    return result + 0;
  }

  get hidden(): HiddenEffect | undefined {
    let best: HiddenEffect | undefined;
    for (const entry of this.entries) {
      if (entry.kind === ActiveEffectKind.HIDDEN && (best === undefined || entry.stealthDc > best.stealthDc)) {
        best = entry;
      }
    }
    return best;
  }

  has(id: string): boolean {
    const trimmed = assertNonEmptyString(id, "ActiveEffect id");
    return this.entries.some((entry) => entry.id === trimmed);
  }

  effect(id: string): ActiveEffect | undefined {
    const trimmed = assertNonEmptyString(id, "ActiveEffect id");
    return this.entries.find((entry) => entry.id === trimmed);
  }

  with(target: ActiveEffectInput | readonly ActiveEffectInput[]): ActiveEffects {
    const list = toArray(target);
    if (list.length === 0) return this;
    const next = mergeEntries(this.entries, list);
    return next === this.entries ? this : new ActiveEffects({ entries: next });
  }

  without(target: string | ActiveEffectFilter): ActiveEffects {
    if (typeof target === "string") {
      const id = assertNonEmptyString(target, "ActiveEffect id");
      const next = this.entries.filter((entry) => entry.id !== id);
      return next.length === this.entries.length ? this : new ActiveEffects({ entries: next });
    }
    const filter = normalizeFilter(target);
    const next = this.entries.filter((entry) => !matchesFilter(entry, filter));
    return next.length === this.entries.length ? this : new ActiveEffects({ entries: next });
  }

  advanceTime(spec: TimeDurationSpec): ActiveEffects {
    const next = advanceTimedTime(this.entries, spec, (entry, duration) => entry.withDuration(duration));
    return next === undefined ? this : new ActiveEffects({ entries: next });
  }

  advanceTurn(actorId: string, phase: TurnPhase): ActiveEffects {
    const next = advanceTimedTurn(this.entries, actorId, phase, (entry, duration) => entry.withDuration(duration));
    return next === undefined ? this : new ActiveEffects({ entries: next });
  }

  finishRest(rest: RestType): ActiveEffects {
    const next = finishTimedRest(this.entries, rest, (entry, duration) => entry.withDuration(duration));
    return next === undefined ? this : new ActiveEffects({ entries: next });
  }

  endConcentration(casterId: string, effectId?: string): ActiveEffects {
    const next = endTimedConcentration(this.entries, casterId, effectId, (entry, duration) => entry.withDuration(duration));
    return next === undefined ? this : new ActiveEffects({ entries: next });
  }
}

const EMPTY_ACTIVE_EFFECTS = new ActiveEffects({});

export function activeEffects(): ActiveEffects {
  return EMPTY_ACTIVE_EFFECTS;
}
