import { normalizeDuration, type Duration, type DurationInput, type TimedEffect } from "../duration/index.js";
import { assertNonEmptyString } from "../internal/validation.js";

export enum ActiveEffectKind {
  AC_BONUS = "ac-bonus",
  AC_FORMULA = "ac-formula",
  SPEED_MODIFIER = "speed-modifier",
  D20_MODIFIER = "d20-modifier",
  HIDDEN = "hidden",
  COMPOSITE = "composite",
  CUSTOM = "custom",
}

export const ALL_ACTIVE_EFFECT_KINDS = Object.freeze([
  ActiveEffectKind.AC_BONUS, ActiveEffectKind.AC_FORMULA, ActiveEffectKind.SPEED_MODIFIER,
  ActiveEffectKind.D20_MODIFIER, ActiveEffectKind.HIDDEN, ActiveEffectKind.COMPOSITE,
  ActiveEffectKind.CUSTOM,
] as const);

export interface ActiveEffectMetadataInit {
  readonly id?: string;
  readonly duration?: DurationInput;
  readonly source?: string;
  readonly originId?: string;
}

export abstract class ActiveEffectBase implements TimedEffect {
  abstract readonly kind: ActiveEffectKind;
  readonly id?: string;
  readonly duration: Duration;
  readonly source?: string;
  readonly originId?: string;

  protected constructor(init: ActiveEffectMetadataInit) {
    if (init.id !== undefined) this.id = assertNonEmptyString(init.id, "ActiveEffect id");
    this.duration = normalizeDuration(init.duration);
    if (init.source !== undefined) this.source = assertNonEmptyString(init.source, "source");
    if (init.originId !== undefined) this.originId = assertNonEmptyString(init.originId, "originId");
  }

  protected metadata(patch: ActiveEffectMetadataInit = {}): ActiveEffectMetadataInit {
    const id = patch.id ?? this.id;
    const source = patch.source ?? this.source;
    const originId = patch.originId ?? this.originId;
    return {
      ...(id !== undefined ? { id } : {}),
      duration: patch.duration ?? this.duration,
      ...(source !== undefined ? { source } : {}),
      ...(originId !== undefined ? { originId } : {}),
    };
  }

  protected abstract rebuild(metadata: ActiveEffectMetadataInit): this;
  abstract equals(other: ActiveEffectBase): boolean;

  protected sameMetadata(other: ActiveEffectBase): boolean {
    return this.id === other.id && this.source === other.source && this.originId === other.originId && this.duration.equals(other.duration);
  }

  withId(id: string): this {
    const trimmed = assertNonEmptyString(id, "ActiveEffect id");
    return trimmed === this.id ? this : this.rebuild(this.metadata({ id: trimmed }));
  }
  withSource(source: string): this {
    const trimmed = assertNonEmptyString(source, "source");
    return trimmed === this.source ? this : this.rebuild(this.metadata({ source: trimmed }));
  }
  withOrigin(originId: string): this {
    const trimmed = assertNonEmptyString(originId, "originId");
    return trimmed === this.originId ? this : this.rebuild(this.metadata({ originId: trimmed }));
  }
  withDuration(duration: DurationInput): this {
    const next = normalizeDuration(duration);
    return next.equals(this.duration) ? this : this.rebuild(this.metadata({ duration: next }));
  }
}
