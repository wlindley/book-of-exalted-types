import { normalizeName } from "../internal/normalize.js";

export const WeaponMastery = Object.freeze({
  CLEAVE: "cleave",
  GRAZE: "graze",
  NICK: "nick",
  PUSH: "push",
  SAP: "sap",
  SLOW: "slow",
  TOPPLE: "topple",
  VEX: "vex",
} as const);

export const STANDARD_WEAPON_MASTERIES = Object.freeze([
  WeaponMastery.CLEAVE,
  WeaponMastery.GRAZE,
  WeaponMastery.NICK,
  WeaponMastery.PUSH,
  WeaponMastery.SAP,
  WeaponMastery.SLOW,
  WeaponMastery.TOPPLE,
  WeaponMastery.VEX,
] as const);

export type StandardWeaponMastery = (typeof STANDARD_WEAPON_MASTERIES)[number];

declare const weaponMasteryBrand: unique symbol;

export type CustomWeaponMastery = string & {
  readonly [weaponMasteryBrand]: "WeaponMastery";
};

export type WeaponMastery = StandardWeaponMastery | CustomWeaponMastery;

const STANDARD_WEAPON_MASTERY_SET: ReadonlySet<string> = new Set(STANDARD_WEAPON_MASTERIES);

export function weaponMastery(name: string): WeaponMastery {
  return normalizeName(name, "Weapon mastery") as WeaponMastery;
}

export function isStandardWeaponMastery(
  value: WeaponMastery,
): value is StandardWeaponMastery {
  return STANDARD_WEAPON_MASTERY_SET.has(value);
}
