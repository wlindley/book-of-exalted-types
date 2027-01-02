import { assertNonEmptyString, assertSafeInteger } from "../internal/validation.js";
import { ActiveEffectBase, ActiveEffectKind, type ActiveEffectMetadataInit } from "./active-effect-base.js";

export enum SpeedModifierMode {
  FLAT = "flat",
  MULTIPLY = "multiply",
  SET_ZERO = "set-zero",
}

export const ALL_SPEED_MODIFIER_MODES = Object.freeze([
  SpeedModifierMode.FLAT, SpeedModifierMode.MULTIPLY, SpeedModifierMode.SET_ZERO,
] as const);

export interface FlatSpeedModifierEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.SPEED_MODIFIER;
  readonly mode?: SpeedModifierMode.FLAT;
  readonly value: number;
  readonly stackingGroup?: string;
  readonly cap?: number;
}

export class FlatSpeedModifierEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.SPEED_MODIFIER;
  readonly mode = SpeedModifierMode.FLAT;
  readonly value: number;
  readonly stackingGroup?: string;
  readonly cap?: number;

  constructor(init: FlatSpeedModifierEffectInit) {
    super(init);
    assertSafeInteger(init.value, "value");
    this.value = init.value + 0;
    if (init.stackingGroup !== undefined) {
      this.stackingGroup = assertNonEmptyString(init.stackingGroup, "stackingGroup");
    }
    if (init.cap !== undefined) {
      if (this.stackingGroup === undefined) throw new RangeError("cap requires a stackingGroup");
      assertSafeInteger(init.cap, "cap");
      if (init.cap === 0) throw new RangeError("cap must be non-zero");
      if (this.value !== 0 && Math.sign(init.cap) !== Math.sign(this.value)) {
        throw new RangeError("cap must have the same sign as value");
      }
      this.cap = init.cap + 0;
    }
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new FlatSpeedModifierEffect({
      ...metadata,
      value: this.value,
      ...(this.stackingGroup !== undefined ? { stackingGroup: this.stackingGroup } : {}),
      ...(this.cap !== undefined ? { cap: this.cap } : {}),
    }) as this;
  }

  withStackingGroup(stackingGroup: string): FlatSpeedModifierEffect {
    const trimmed = assertNonEmptyString(stackingGroup, "stackingGroup");
    return trimmed === this.stackingGroup
      ? this
      : new FlatSpeedModifierEffect({
          ...this.metadata(), value: this.value, stackingGroup: trimmed,
          ...(this.cap !== undefined ? { cap: this.cap } : {}),
        });
  }

  withCap(cap: number, stackingGroup: string): FlatSpeedModifierEffect {
    const trimmed = assertNonEmptyString(stackingGroup, "stackingGroup");
    return cap === this.cap && trimmed === this.stackingGroup
      ? this
      : new FlatSpeedModifierEffect({ ...this.metadata(), value: this.value, stackingGroup: trimmed, cap });
  }

  override equals(other: ActiveEffectBase): boolean {
    return (
      other instanceof FlatSpeedModifierEffect &&
      this.value === other.value &&
      this.stackingGroup === other.stackingGroup &&
      this.cap === other.cap &&
      this.sameMetadata(other)
    );
  }
}

export function flatSpeedModifier(value: number): FlatSpeedModifierEffect {
  return new FlatSpeedModifierEffect({ value });
}

export interface MultiplySpeedModifierEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.SPEED_MODIFIER;
  readonly mode?: SpeedModifierMode.MULTIPLY;
  readonly value: number;
}

export class MultiplySpeedModifierEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.SPEED_MODIFIER;
  readonly mode = SpeedModifierMode.MULTIPLY;
  readonly value: number;

  constructor(init: MultiplySpeedModifierEffectInit) {
    super(init);
    if (!Number.isFinite(init.value) || init.value <= 0) {
      throw new RangeError("multiplier must be a positive finite number");
    }
    this.value = init.value;
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new MultiplySpeedModifierEffect({ ...metadata, value: this.value }) as this;
  }

  override equals(other: ActiveEffectBase): boolean {
    return other instanceof MultiplySpeedModifierEffect && this.value === other.value && this.sameMetadata(other);
  }
}

export function multiplySpeedModifier(value: number): MultiplySpeedModifierEffect {
  return new MultiplySpeedModifierEffect({ value });
}

export interface ZeroSpeedModifierEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.SPEED_MODIFIER;
  readonly mode?: SpeedModifierMode.SET_ZERO;
}

export class ZeroSpeedModifierEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.SPEED_MODIFIER;
  readonly mode = SpeedModifierMode.SET_ZERO;

  constructor(init: ZeroSpeedModifierEffectInit) {
    super(init);
    Object.freeze(this);
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this {
    return new ZeroSpeedModifierEffect(metadata) as this;
  }

  override equals(other: ActiveEffectBase): boolean {
    return other instanceof ZeroSpeedModifierEffect && this.sameMetadata(other);
  }
}

export function zeroSpeedModifier(): ZeroSpeedModifierEffect {
  return new ZeroSpeedModifierEffect({});
}

export type SpeedModifierEffect =
  | FlatSpeedModifierEffect
  | MultiplySpeedModifierEffect
  | ZeroSpeedModifierEffect;
