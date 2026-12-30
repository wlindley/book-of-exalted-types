import { Ability, type AbilityScores } from "../abilities/index.js";
import type { D20Test, D20TestInterceptor } from "../d20-test/index.js";
import type { SavingThrowContext } from "../saving-throws/index.js";
import { Skill, type AbilityCheckContext } from "../skills/index.js";
import type { Armor } from "./armor.js";
import type { EquipmentProficiencies } from "./proficiencies.js";
import type { Weapon } from "./weapon.js";

export interface EquipmentAttackContext {
  readonly kind: "attack-roll";
  readonly ability?: Ability;
}

export interface EquipmentD20Snapshot {
  readonly test: AbilityCheckContext | SavingThrowContext | EquipmentAttackContext;
  readonly abilities?: AbilityScores;
  readonly armor?: Armor;
  readonly proficiencies?: EquipmentProficiencies;
  readonly weapon?: Weapon;
}

export interface EquipmentInterceptorOptions {
  readonly priority?: number;
}

function isStrOrDex(ability: Ability | undefined): boolean {
  return ability === Ability.STR || ability === Ability.DEX;
}

function involvesStrOrDex(test: EquipmentD20Snapshot["test"]): boolean {
  if (test.kind === "saving-throw") {
    return test.saveKind === "ability" && isStrOrDex(test.ability);
  }
  return isStrOrDex(test.ability);
}

function hasArmorStealthDisadvantage(snapshot: EquipmentD20Snapshot): boolean {
  return (
    snapshot.armor?.stealthDisadvantage === true &&
    snapshot.test.kind === "ability-check" &&
    snapshot.test.ability === Ability.DEX &&
    snapshot.test.skill === Skill.STEALTH
  );
}

function hasUntrainedArmorDisadvantage(snapshot: EquipmentD20Snapshot): boolean {
  return (
    snapshot.armor !== undefined &&
    snapshot.proficiencies !== undefined &&
    !snapshot.proficiencies.hasArmorTraining(snapshot.armor) &&
    involvesStrOrDex(snapshot.test)
  );
}

function hasHeavyWeaponDisadvantage(snapshot: EquipmentD20Snapshot): boolean {
  return (
    snapshot.test.kind === "attack-roll" &&
    snapshot.weapon !== undefined &&
    snapshot.abilities !== undefined &&
    snapshot.weapon.hasHeavyDisadvantageFor(snapshot.abilities)
  );
}

function applyEquipmentEffects<TContext>(
  test: D20Test<TContext>,
  snapshot: EquipmentD20Snapshot,
): D20Test<TContext> {
  let next = test;
  if (hasArmorStealthDisadvantage(snapshot)) {
    next = next.withDisadvantage(snapshot.armor!.name);
  }
  if (hasUntrainedArmorDisadvantage(snapshot)) {
    next = next.withDisadvantage("No Armor Training");
  }
  if (hasHeavyWeaponDisadvantage(snapshot)) {
    next = next.withDisadvantage("Heavy Weapon");
  }
  return next;
}

export function equipmentD20Interceptor<TContext extends EquipmentD20Snapshot>(
  options?: EquipmentInterceptorOptions,
): D20TestInterceptor<TContext>;
export function equipmentD20Interceptor<TContext>(
  extract: (context: TContext) => EquipmentD20Snapshot | undefined,
  options?: EquipmentInterceptorOptions,
): D20TestInterceptor<TContext>;
export function equipmentD20Interceptor<TContext>(
  extractOrOptions?:
    | ((context: TContext) => EquipmentD20Snapshot | undefined)
    | EquipmentInterceptorOptions,
  maybeOptions?: EquipmentInterceptorOptions,
): D20TestInterceptor<TContext> {
  const extract =
    typeof extractOrOptions === "function"
      ? extractOrOptions
      : (context: TContext) => context as unknown as EquipmentD20Snapshot;
  const options = typeof extractOrOptions === "function" ? maybeOptions : extractOrOptions;
  return {
    ...(options?.priority !== undefined ? { priority: options.priority } : {}),
    beforeRoll(event) {
      const snapshot = extract(event.test.context);
      if (snapshot === undefined) return;
      return applyEquipmentEffects(event.test, snapshot);
    },
  };
}
