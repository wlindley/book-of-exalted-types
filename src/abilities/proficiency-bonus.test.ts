import { describe, expect, it } from "vitest";
import { ProficiencyBonus } from "./index.js";

describe("ProficiencyBonus", () => {
  it("stores the proficiency bonus value", () => {
    expect(new ProficiencyBonus(3).value).toBe(3);
  });

  it("freezes ProficiencyBonus instances", () => {
    expect(Object.isFrozen(new ProficiencyBonus(3))).toBe(true);
  });

  it("allows zero as a custom proficiency bonus", () => {
    expect(new ProficiencyBonus(0).value).toBe(0);
  });

  it("normalizes negative zero to positive zero", () => {
    const pb = new ProficiencyBonus(-0);

    expect(Object.is(pb.value, 0)).toBe(true);
    expect(Object.is(pb.half, 0)).toBe(true);
    expect(Object.is(pb.doubled, 0)).toBe(true);
  });

  it.each([
    [0, 0],
    [2, 1],
    [3, 1],
    [4, 2],
    [5, 2],
    [9, 4],
  ])("computes rounded-down half for +%i -> +%i", (value, expectedHalf) => {
    expect(new ProficiencyBonus(value).half).toBe(expectedHalf);
  });

  it.each([
    [0, 0],
    [2, 4],
    [3, 6],
    [6, 12],
    [Math.floor(Number.MAX_SAFE_INTEGER / 2), Number.MAX_SAFE_INTEGER - 1],
  ])("computes doubled bonus for +%i -> +%i", (value, expectedDoubled) => {
    expect(new ProficiencyBonus(value).doubled).toBe(expectedDoubled);
  });

  it("throws RangeError if doubled exceeds MAX_SAFE_INTEGER", () => {
    const pb = new ProficiencyBonus(Math.floor(Number.MAX_SAFE_INTEGER / 2) + 1);
    expect(() => pb.doubled).toThrow(RangeError);
  });

  it("round-trips cleanly through JSON serialization", () => {
    const original = ProficiencyBonus.fromLevel(9);
    const parsed = JSON.parse(JSON.stringify(original)) as { value: number };
    expect(new ProficiencyBonus(parsed.value)).toEqual(original);
  });

  it.each([
    ["negative", -1],
    ["non-integer", 2.5],
    ["NaN", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["unsafe integer", Number.MAX_SAFE_INTEGER + 1],
  ])("throws RangeError for %s value", (_label, value) => {
    expect(() => new ProficiencyBonus(value)).toThrow(RangeError);
  });

  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [12, 4],
    [13, 5],
    [16, 5],
    [17, 6],
    [20, 6],
    [21, 7],
    [25, 8],
    [29, 9],
    [30, 9],
    [33, 10],
  ])("derives level %i -> +%i via fromLevel", (level, expected) => {
    expect(ProficiencyBonus.fromLevel(level).value).toBe(expected);
  });

  it.each([
    ["zero", 0],
    ["negative", -1],
    ["non-integer", 1.5],
    ["NaN", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["unsafe integer", Number.MAX_SAFE_INTEGER + 1],
  ])("throws RangeError in fromLevel for %s level", (_label, level) => {
    expect(() => ProficiencyBonus.fromLevel(level)).toThrow(RangeError);
  });

  it.each([
    [0, 2],
    [0.125, 2],
    [0.25, 2],
    [0.5, 2],
    [1, 2],
    [4, 2],
    [5, 3],
    [17, 6],
    [29, 9],
    [30, 9],
    [33, 10],
  ])("derives CR %s -> +%i via fromCR", (cr, expected) => {
    expect(ProficiencyBonus.fromCR(cr).value).toBe(expected);
  });

  it.each([
    ["negative", -1],
    ["invalid sub-1 fraction", 0.3],
    ["fractional > 1", 1.5],
    ["NaN", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["unsafe integer", Number.MAX_SAFE_INTEGER + 1],
  ])("throws RangeError in fromCR for %s CR", (_label, cr) => {
    expect(() => ProficiencyBonus.fromCR(cr)).toThrow(RangeError);
  });
});
