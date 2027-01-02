import { assertNonEmptyString, assertSafeInteger } from "../internal/validation.js";
import { ActiveEffectBase, ActiveEffectKind, type ActiveEffectMetadataInit } from "./active-effect-base.js";
import type { AcFormulaEffect } from "./ac-formula-effect.js";
import type { D20ModifierEffect } from "./d20-effect.js";
import type { SpeedModifierEffect } from "./speed-effect.js";

export interface AcBonusEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.AC_BONUS;
  readonly value: number;
}

export class AcBonusEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.AC_BONUS;
  readonly value: number;

  constructor(init: AcBonusEffectInit) {
    super(init);
    assertSafeInteger(init.value, "value");
    this.value = init.value + 0;
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new AcBonusEffect({ ...metadata, value: this.value }) as this;
  }
  override equals(other: ActiveEffectBase): boolean {
    return other instanceof AcBonusEffect && this.value === other.value && this.sameMetadata(other);
  }
}

export function acBonus(value: number): AcBonusEffect { return new AcBonusEffect({ value }); }

export interface HiddenEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.HIDDEN;
  readonly stealthDc: number;
}

export class HiddenEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.HIDDEN;
  readonly stealthDc: number;

  constructor(init: HiddenEffectInit) {
    super(init);
    assertSafeInteger(init.stealthDc, "stealthDc");
    this.stealthDc = init.stealthDc + 0;
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new HiddenEffect({ ...metadata, stealthDc: this.stealthDc }) as this;
  }
  override equals(other: ActiveEffectBase): boolean {
    return other instanceof HiddenEffect && this.stealthDc === other.stealthDc && this.sameMetadata(other);
  }
}

export function hiddenEffect(stealthDc: number): HiddenEffect { return new HiddenEffect({ stealthDc }); }

function deepFreezeValue(value: unknown): unknown {
  if (Array.isArray(value)) return Object.freeze(value.map(deepFreezeValue));
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) copy[key] = deepFreezeValue(entry);
    return Object.freeze(copy);
  }
  return value;
}

export interface CustomActiveEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.CUSTOM;
  readonly effectId: string;
  readonly data?: Readonly<Record<string, unknown>>;
}

export class CustomActiveEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.CUSTOM;
  readonly effectId: string;
  readonly data?: Readonly<Record<string, unknown>>;

  constructor(init: CustomActiveEffectInit) {
    super(init);
    this.effectId = assertNonEmptyString(init.effectId, "effectId");
    if (init.data !== undefined) this.data = deepFreezeValue(init.data) as Readonly<Record<string, unknown>>;
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new CustomActiveEffect({
      ...metadata, effectId: this.effectId, ...(this.data !== undefined ? { data: this.data } : {}),
    }) as this;
  }
  withData(data: Readonly<Record<string, unknown>>): CustomActiveEffect {
    return new CustomActiveEffect({ ...this.metadata(), effectId: this.effectId, data });
  }
  withoutData(): CustomActiveEffect {
    return this.data === undefined ? this : new CustomActiveEffect({ ...this.metadata(), effectId: this.effectId });
  }
  override equals(other: ActiveEffectBase): boolean {
    return (
      other instanceof CustomActiveEffect &&
      this.effectId === other.effectId &&
      JSON.stringify(this.data) === JSON.stringify(other.data) &&
      this.sameMetadata(other)
    );
  }
}

export function customEffect(effectId: string): CustomActiveEffect { return new CustomActiveEffect({ effectId }); }

export type ActiveEffect = AcBonusEffect | AcFormulaEffect | SpeedModifierEffect | D20ModifierEffect | HiddenEffect | CustomActiveEffect;
