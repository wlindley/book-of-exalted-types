import type { PartialAbilityScores } from "../abilities/index.js";
import {
  HitPoints,
  ZeroHpRule,
  hitPoints,
  objectDefenses,
  type DamageDefenses,
} from "../defenses/index.js";
import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import type { SavingThrowSubject } from "../saving-throws/index.js";
import type { Damageable } from "./damageable.js";
import type { Senses } from "./senses.js";
import type { Size } from "./size.js";
import { assertNonEmptyString } from "./validation.js";

export interface GameObjectInit {
  readonly id: string;
  readonly name: string;
  readonly size: Size;
  readonly armorClass: number;
  readonly hitPoints: number | HitPoints;
  readonly damageDefenses?: DamageDefenses;
  readonly abilities?: PartialAbilityScores;
  readonly senses?: Senses;
}

interface GameObjectPatch {
  readonly name?: string;
  readonly size?: Size;
  readonly armorClass?: number;
  readonly hitPoints?: HitPoints;
  readonly damageDefenses?: DamageDefenses;
  readonly abilities?: PartialAbilityScores | undefined;
  readonly senses?: Senses | undefined;
}

export class GameObject implements Damageable, SavingThrowSubject {
  readonly id: string;
  readonly name: string;
  readonly size: Size;
  readonly armorClass: number;
  readonly hitPoints: HitPoints;
  readonly damageDefenses: DamageDefenses;
  readonly abilities?: PartialAbilityScores;
  readonly senses?: Senses;

  constructor(init: GameObjectInit) {
    this.id = assertNonEmptyString(init.id, "GameObject id");
    this.name = assertNonEmptyString(init.name, "GameObject name");
    this.size = init.size;
    assertSafeIntegerAtLeast(init.armorClass, 0, "armorClass");
    this.armorClass = init.armorClass + 0;
    this.hitPoints =
      init.hitPoints instanceof HitPoints
        ? init.hitPoints
        : hitPoints(init.hitPoints, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    this.damageDefenses = init.damageDefenses ?? objectDefenses();
    if (init.abilities !== undefined) this.abilities = init.abilities;
    if (init.senses !== undefined) this.senses = init.senses;
    Object.freeze(this);
  }

  get isDestroyed(): boolean {
    return this.hitPoints.current === 0;
  }

  #with(patch: GameObjectPatch): GameObject {
    const abilities = "abilities" in patch ? patch.abilities : this.abilities;
    const nextSenses = "senses" in patch ? patch.senses : this.senses;
    return new GameObject({
      id: this.id,
      name: patch.name ?? this.name,
      size: patch.size ?? this.size,
      armorClass: patch.armorClass ?? this.armorClass,
      hitPoints: patch.hitPoints ?? this.hitPoints,
      damageDefenses: patch.damageDefenses ?? this.damageDefenses,
      ...(abilities !== undefined ? { abilities } : {}),
      ...(nextSenses !== undefined ? { senses: nextSenses } : {}),
    });
  }

  withName(name: string): GameObject {
    const trimmed = assertNonEmptyString(name, "GameObject name");
    return trimmed === this.name ? this : this.#with({ name: trimmed });
  }

  withSize(size: Size): GameObject {
    return size === this.size ? this : this.#with({ size });
  }

  withArmorClass(armorClass: number): GameObject {
    assertSafeIntegerAtLeast(armorClass, 0, "armorClass");
    const normalized = armorClass + 0;
    return normalized === this.armorClass ? this : this.#with({ armorClass: normalized });
  }

  withHitPoints(nextHitPoints: HitPoints): GameObject {
    return nextHitPoints === this.hitPoints ? this : this.#with({ hitPoints: nextHitPoints });
  }

  withDamageDefenses(nextDefenses: DamageDefenses): GameObject {
    return nextDefenses === this.damageDefenses
      ? this
      : this.#with({ damageDefenses: nextDefenses });
  }

  withAbilities(abilities: PartialAbilityScores): GameObject {
    return abilities === this.abilities ? this : this.#with({ abilities });
  }

  withoutAbilities(): GameObject {
    return this.abilities === undefined ? this : this.#with({ abilities: undefined });
  }

  withSenses(nextSenses: Senses): GameObject {
    return nextSenses === this.senses ? this : this.#with({ senses: nextSenses });
  }

  withoutSenses(): GameObject {
    return this.senses === undefined ? this : this.#with({ senses: undefined });
  }
}

export function gameObject(init: GameObjectInit): GameObject {
  return new GameObject(init);
}
