import { D10, D12, D20, D4, D6, D8, type Die } from "../dice/index.js";

export enum Size {
  TINY = "tiny",
  SMALL = "small",
  MEDIUM = "medium",
  LARGE = "large",
  HUGE = "huge",
  GARGANTUAN = "gargantuan",
}

export const ALL_SIZES = Object.freeze([
  Size.TINY,
  Size.SMALL,
  Size.MEDIUM,
  Size.LARGE,
  Size.HUGE,
  Size.GARGANTUAN,
] as const);

const SPACE_FEET: Readonly<Record<Size, number>> = {
  [Size.TINY]: 2.5,
  [Size.SMALL]: 5,
  [Size.MEDIUM]: 5,
  [Size.LARGE]: 10,
  [Size.HUGE]: 15,
  [Size.GARGANTUAN]: 20,
};

const HIT_DIE: Readonly<Record<Size, Die>> = {
  [Size.TINY]: D4,
  [Size.SMALL]: D6,
  [Size.MEDIUM]: D8,
  [Size.LARGE]: D10,
  [Size.HUGE]: D12,
  [Size.GARGANTUAN]: D20,
};

export function spaceFeetOf(size: Size): number {
  return SPACE_FEET[size];
}

export function hitDieOf(size: Size): Die {
  return HIT_DIE[size];
}

export function sizeRank(size: Size): number {
  return ALL_SIZES.indexOf(size);
}
