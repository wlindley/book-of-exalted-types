import { describe, expect, it } from "vitest";
import { D10, D12, D20, D4, D6, D8 } from "../dice/index.js";
import { ALL_SIZES, Size, hitDieOf, sizeRank, spaceFeetOf } from "./index.js";

describe("Size", () => {
  it("lists all six SRD sizes in ascending order as a frozen tuple", () => {
    expect(ALL_SIZES).toEqual([
      Size.TINY,
      Size.SMALL,
      Size.MEDIUM,
      Size.LARGE,
      Size.HUGE,
      Size.GARGANTUAN,
    ]);
    expect(Object.isFrozen(ALL_SIZES)).toBe(true);
  });

  it.each([
    [Size.TINY, 2.5],
    [Size.SMALL, 5],
    [Size.MEDIUM, 5],
    [Size.LARGE, 10],
    [Size.HUGE, 15],
    [Size.GARGANTUAN, 20],
  ])("derives SRD occupied space in feet for %s", (size, expected) => {
    expect(spaceFeetOf(size)).toBe(expected);
  });

  it.each([
    [Size.TINY, D4],
    [Size.SMALL, D6],
    [Size.MEDIUM, D8],
    [Size.LARGE, D10],
    [Size.HUGE, D12],
    [Size.GARGANTUAN, D20],
  ])("derives SRD monster hit die for %s", (size, expected) => {
    expect(hitDieOf(size)).toBe(expected);
  });

  it.each([
    [Size.TINY, 0],
    [Size.SMALL, 1],
    [Size.MEDIUM, 2],
    [Size.LARGE, 3],
    [Size.HUGE, 4],
    [Size.GARGANTUAN, 5],
  ])("returns ascending ordinal rank for %s", (size, expected) => {
    expect(sizeRank(size)).toBe(expected);
  });
});
