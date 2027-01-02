import { toArray } from "../internal/normalize.js";
import { AcFormulaEffect, type AcFormulaEffectInit } from "./ac-formula-effect.js";
import { ActiveEffectBase, ActiveEffectKind, type ActiveEffectMetadataInit } from "./active-effect-base.js";
import {
  AcBonusEffect, CustomActiveEffect, HiddenEffect,
  type AcBonusEffectInit, type CustomActiveEffectInit, type HiddenEffectInit,
} from "./active-effect.js";
import { D20ModifierEffect, type D20ModifierEffectInit } from "./d20-effect.js";
import {
  FlatSpeedModifierEffect, MultiplySpeedModifierEffect, SpeedModifierMode, ZeroSpeedModifierEffect,
  type FlatSpeedModifierEffectInit, type MultiplySpeedModifierEffectInit, type SpeedModifierEffect,
  type ZeroSpeedModifierEffectInit,
} from "./speed-effect.js";

export type LeafActiveEffect =
  | AcBonusEffect | AcFormulaEffect | SpeedModifierEffect
  | D20ModifierEffect | HiddenEffect | CustomActiveEffect;

export type ActiveEffect = LeafActiveEffect | CompositeEffect;

export type ActiveEffectSnapshot =
  | (AcBonusEffectInit & { readonly kind: ActiveEffectKind.AC_BONUS })
  | (AcFormulaEffectInit & { readonly kind: ActiveEffectKind.AC_FORMULA })
  | (FlatSpeedModifierEffectInit & { readonly kind: ActiveEffectKind.SPEED_MODIFIER; readonly mode: SpeedModifierMode.FLAT })
  | (MultiplySpeedModifierEffectInit & { readonly kind: ActiveEffectKind.SPEED_MODIFIER; readonly mode: SpeedModifierMode.MULTIPLY })
  | (ZeroSpeedModifierEffectInit & { readonly kind: ActiveEffectKind.SPEED_MODIFIER; readonly mode: SpeedModifierMode.SET_ZERO })
  | (D20ModifierEffectInit & { readonly kind: ActiveEffectKind.D20_MODIFIER })
  | (HiddenEffectInit & { readonly kind: ActiveEffectKind.HIDDEN })
  | (CompositeEffectInit & { readonly kind: ActiveEffectKind.COMPOSITE })
  | (CustomActiveEffectInit & { readonly kind: ActiveEffectKind.CUSTOM });

export type ActiveEffectInput = ActiveEffect | ActiveEffectSnapshot;

export interface CompositeEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.COMPOSITE;
  readonly effects: readonly ActiveEffectInput[];
}

export class CompositeEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.COMPOSITE;
  readonly effects: readonly ActiveEffect[];

  constructor(init: CompositeEffectInit) {
    super(init);
    if (init.effects.length === 0) throw new RangeError("CompositeEffect effects must not be empty");
    this.effects = Object.freeze(init.effects.map(normalizeActiveEffect));
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new CompositeEffect({ ...metadata, effects: this.effects }) as this;
  }

  with(target: ActiveEffectInput | readonly ActiveEffectInput[]): CompositeEffect {
    const incoming = toArray(target);
    return incoming.length === 0 ? this : new CompositeEffect({ ...this.metadata(), effects: [...this.effects, ...incoming] });
  }

  override equals(other: ActiveEffectBase): boolean {
    return (
      other instanceof CompositeEffect &&
      this.effects.length === other.effects.length &&
      this.effects.every((effect, index) => effect.equals(other.effects[index]!)) &&
      this.sameMetadata(other)
    );
  }
}

export function compositeEffect(effects: ActiveEffectInput | readonly ActiveEffectInput[]): CompositeEffect {
  return new CompositeEffect({ effects: toArray(effects) });
}

export function normalizeActiveEffect(input: ActiveEffectInput): ActiveEffect {
  if (input instanceof ActiveEffectBase) return input;
  switch (input.kind) {
    case ActiveEffectKind.AC_BONUS: return new AcBonusEffect(input);
    case ActiveEffectKind.AC_FORMULA: return new AcFormulaEffect(input);
    case ActiveEffectKind.SPEED_MODIFIER:
      switch (input.mode) {
        case SpeedModifierMode.FLAT: return new FlatSpeedModifierEffect(input);
        case SpeedModifierMode.MULTIPLY: return new MultiplySpeedModifierEffect(input);
        case SpeedModifierMode.SET_ZERO: return new ZeroSpeedModifierEffect(input);
      }
    case ActiveEffectKind.D20_MODIFIER: return new D20ModifierEffect(input);
    case ActiveEffectKind.HIDDEN: return new HiddenEffect(input);
    case ActiveEffectKind.COMPOSITE: return new CompositeEffect(input);
    case ActiveEffectKind.CUSTOM: return new CustomActiveEffect(input);
  }
}

function inheritMetadata(effect: LeafActiveEffect, source?: string, originId?: string): LeafActiveEffect {
  let next: LeafActiveEffect = effect;
  if (next.source === undefined && source !== undefined) next = next.withSource(source);
  if (next.originId === undefined && originId !== undefined) next = next.withOrigin(originId);
  return next;
}

export function flattenActiveEffects(
  entries: readonly ActiveEffect[],
  source?: string,
  originId?: string,
): readonly LeafActiveEffect[] {
  const result: LeafActiveEffect[] = [];
  for (const entry of entries) {
    if (entry.kind === ActiveEffectKind.COMPOSITE) {
      result.push(...flattenActiveEffects(entry.effects, entry.source ?? source, entry.originId ?? originId));
    } else {
      result.push(inheritMetadata(entry, source, originId));
    }
  }
  return result;
}
