import type { Ability } from "../abilities/index.js";
import { DicePool, Die, dice, type DiceGroup } from "../dice/index.js";
import { tool, type Tool } from "../equipment/index.js";
import { toArray } from "../internal/normalize.js";
import { assertNonEmptyString } from "../internal/validation.js";
import { skill, type Skill } from "../skills/index.js";
import { ActiveEffectBase, ActiveEffectKind, type ActiveEffectMetadataInit } from "./active-effect-base.js";

export enum D20ModifierScope {
  ATTACKS_BY = "attacks-by",
  ATTACKS_AGAINST = "attacks-against",
  SAVES = "saves",
  ABILITY_CHECKS = "ability-checks",
}

export const ALL_D20_MODIFIER_SCOPES = Object.freeze([
  D20ModifierScope.ATTACKS_BY, D20ModifierScope.ATTACKS_AGAINST, D20ModifierScope.SAVES, D20ModifierScope.ABILITY_CHECKS,
] as const);

export interface SerializedDicePool {
  readonly groups: readonly { readonly count: number; readonly die: { readonly sides: number }; readonly sign: 1 | -1 }[];
  readonly modifiers: readonly number[];
}

export interface D20ModifierEffectInit extends ActiveEffectMetadataInit {
  readonly kind?: ActiveEffectKind.D20_MODIFIER;
  readonly scope: D20ModifierScope;
  readonly advantage?: boolean;
  readonly disadvantage?: boolean;
  readonly bonus?: DicePool | SerializedDicePool;
  readonly abilities?: readonly Ability[];
  readonly skills?: readonly Skill[];
  readonly tools?: readonly Tool[];
  readonly targetId?: string;
  readonly excludeActorId?: string;
  readonly requireTargetCanSee?: boolean;
  readonly requireActiveSpeed?: boolean;
  readonly consumeOnUse?: boolean;
}

const EMPTY_POOL = dice();

function normalizeDicePool(input?: DicePool | SerializedDicePool): DicePool {
  if (input === undefined) return EMPTY_POOL;
  if (input instanceof DicePool) return input;
  const groups: DiceGroup[] = input.groups.map((g) => ({ count: g.count, die: new Die(g.die.sides), sign: g.sign }));
  return new DicePool(groups, input.modifiers);
}

function combinePools(base: DicePool, other: DicePool, sign: 1 | -1): DicePool {
  if (other.groups.length === 0 && other.modifiers.length === 0) return base;
  const addedGroups = sign === 1 ? other.groups : other.groups.map((g) => ({ ...g, sign: (g.sign * -1) as 1 | -1 }));
  const addedMods = sign === 1 ? other.modifiers : other.modifiers.map((m) => -m);
  return new DicePool([...base.groups, ...addedGroups], [...base.modifiers, ...addedMods]);
}

function freezeNonEmpty<T>(items: readonly T[], label: string): readonly T[] {
  if (items.length === 0) throw new RangeError(`${label} must not be empty`);
  return Object.freeze([...new Set(items)]);
}

function sameList<T>(a: readonly T[] | undefined, b: readonly T[] | undefined): boolean {
  if (a === b) return true;
  return a !== undefined && b !== undefined && a.length === b.length && a.every((v, i) => v === b[i]);
}

export class D20ModifierEffect extends ActiveEffectBase {
  readonly kind = ActiveEffectKind.D20_MODIFIER;
  readonly scope: D20ModifierScope;
  readonly advantage: boolean;
  readonly disadvantage: boolean;
  readonly bonus: DicePool;
  readonly abilities?: readonly Ability[];
  readonly skills?: readonly Skill[];
  readonly tools?: readonly Tool[];
  readonly targetId?: string;
  readonly excludeActorId?: string;
  readonly requireTargetCanSee: boolean;
  readonly requireActiveSpeed: boolean;
  readonly consumeOnUse: boolean;

  constructor(init: D20ModifierEffectInit) {
    super(init);
    this.scope = init.scope;
    this.advantage = init.advantage ?? false;
    this.disadvantage = init.disadvantage ?? false;
    this.bonus = normalizeDicePool(init.bonus);
    if (init.abilities !== undefined) this.abilities = freezeNonEmpty(init.abilities, "abilities");
    if (init.skills !== undefined) this.skills = freezeNonEmpty(init.skills.map(skill), "skills");
    if (init.tools !== undefined) this.tools = freezeNonEmpty(init.tools.map(tool), "tools");
    if (init.targetId !== undefined) this.targetId = assertNonEmptyString(init.targetId, "targetId");
    if (init.excludeActorId !== undefined) this.excludeActorId = assertNonEmptyString(init.excludeActorId, "excludeActorId");
    this.requireTargetCanSee = init.requireTargetCanSee ?? false;
    this.requireActiveSpeed = init.requireActiveSpeed ?? false;
    this.consumeOnUse = init.consumeOnUse ?? false;
    Object.freeze(this);
  }

  #with(patch: Partial<D20ModifierEffectInit>): D20ModifierEffect {
    const abilities = "abilities" in patch ? patch.abilities : this.abilities;
    const skills = "skills" in patch ? patch.skills : this.skills;
    const tools = "tools" in patch ? patch.tools : this.tools;
    const targetId = "targetId" in patch ? patch.targetId : this.targetId;
    const excludeActorId = "excludeActorId" in patch ? patch.excludeActorId : this.excludeActorId;
    return new D20ModifierEffect({
      ...this.metadata(patch), scope: this.scope,
      advantage: patch.advantage ?? this.advantage, disadvantage: patch.disadvantage ?? this.disadvantage,
      bonus: patch.bonus ?? this.bonus,
      ...(abilities !== undefined ? { abilities } : {}), ...(skills !== undefined ? { skills } : {}),
      ...(tools !== undefined ? { tools } : {}), ...(targetId !== undefined ? { targetId } : {}),
      ...(excludeActorId !== undefined ? { excludeActorId } : {}),
      requireTargetCanSee: patch.requireTargetCanSee ?? this.requireTargetCanSee,
      requireActiveSpeed: patch.requireActiveSpeed ?? this.requireActiveSpeed,
      consumeOnUse: patch.consumeOnUse ?? this.consumeOnUse,
    });
  }

  protected override rebuild(metadata: ActiveEffectMetadataInit): this { return this.#with(metadata) as this; }

  withAdvantage(): D20ModifierEffect { return this.advantage ? this : this.#with({ advantage: true }); }
  withDisadvantage(): D20ModifierEffect { return this.disadvantage ? this : this.#with({ disadvantage: true }); }
  plus(value: number | DicePool): D20ModifierEffect {
    const next = typeof value === "number" ? this.bonus.plus(value) : combinePools(this.bonus, value, 1);
    return next === this.bonus ? this : this.#with({ bonus: next });
  }
  minus(value: number | DicePool): D20ModifierEffect {
    const next = typeof value === "number" ? this.bonus.minus(value) : combinePools(this.bonus, value, -1);
    return next === this.bonus ? this : this.#with({ bonus: next });
  }
  withAbilities(target: Ability | readonly Ability[]): D20ModifierEffect { return this.#with({ abilities: toArray(target) }); }
  withSkills(target: Skill | readonly Skill[]): D20ModifierEffect { return this.#with({ skills: toArray(target) }); }
  withTools(target: Tool | readonly Tool[]): D20ModifierEffect { return this.#with({ tools: toArray(target) }); }
  withTarget(targetId: string): D20ModifierEffect { return this.#with({ targetId }); }
  withExcludedActor(actorId: string): D20ModifierEffect { return this.#with({ excludeActorId: actorId }); }
  withRequireTargetCanSee(): D20ModifierEffect { return this.requireTargetCanSee ? this : this.#with({ requireTargetCanSee: true }); }
  withRequireActiveSpeed(): D20ModifierEffect { return this.requireActiveSpeed ? this : this.#with({ requireActiveSpeed: true }); }
  withConsumeOnUse(): D20ModifierEffect { return this.consumeOnUse ? this : this.#with({ consumeOnUse: true }); }

  override equals(other: ActiveEffectBase): boolean {
    return (
      other instanceof D20ModifierEffect &&
      this.scope === other.scope &&
      this.advantage === other.advantage &&
      this.disadvantage === other.disadvantage &&
      JSON.stringify(this.bonus) === JSON.stringify(other.bonus) &&
      sameList(this.abilities, other.abilities) &&
      sameList(this.skills, other.skills) &&
      sameList(this.tools, other.tools) &&
      this.targetId === other.targetId &&
      this.excludeActorId === other.excludeActorId &&
      this.requireTargetCanSee === other.requireTargetCanSee &&
      this.requireActiveSpeed === other.requireActiveSpeed &&
      this.consumeOnUse === other.consumeOnUse &&
      this.sameMetadata(other)
    );
  }
}

export function d20Modifier(scope: D20ModifierScope): D20ModifierEffect {
  return new D20ModifierEffect({ scope });
}
