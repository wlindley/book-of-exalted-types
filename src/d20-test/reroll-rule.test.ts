import { describe, expect, it } from "vitest";
import { RerollFacesRule } from "./reroll-rule.js";

describe("RerollFacesRule", () => {
  it("selects a single matching slot by default", () => {
    const rule = new RerollFacesRule([1], { source: "Halfling Luck" });
    expect(rule.faces).toEqual([1]);
    expect(rule.maxRerolls).toBe(1);
    expect(rule.source).toBe("Halfling Luck");
    expect(rule.selectSlotsToReroll([1, 15], 1)).toEqual([0]);
  });

  it("caps rerolls to one die when multiple slots match by default", () => {
    const rule = new RerollFacesRule([1]);
    expect(rule.selectSlotsToReroll([1, 1], 0)).toEqual([0]);
  });

  it("prioritizes the selected slot when multiple slots match", () => {
    const rule = new RerollFacesRule([1, 2]);
    expect(rule.selectSlotsToReroll([2, 1], 1)).toEqual([1]);
  });

  it("supports rerolling multiple matching slots when maxRerolls > 1", () => {
    const rule = new RerollFacesRule([1, 2], { maxRerolls: 2 });
    expect(rule.selectSlotsToReroll([2, 1, 14], 1)).toEqual([1, 0]);
  });

  it("returns empty array when no slot matches", () => {
    const rule = new RerollFacesRule([1]);
    expect(rule.selectSlotsToReroll([7, 14], 1)).toEqual([]);
  });

  it("deduplicates repeated faces", () => {
    const rule = new RerollFacesRule([1, 1, 2]);
    expect(rule.faces).toEqual([1, 2]);
  });

  it("rejects empty faces", () => {
    expect(() => new RerollFacesRule([])).toThrow(RangeError);
  });

  it("rejects faces below 1", () => {
    expect(() => new RerollFacesRule([0])).toThrow(RangeError);
  });

  it("rejects faces above 20", () => {
    expect(() => new RerollFacesRule([21])).toThrow(RangeError);
  });

  it("rejects non-positive maxRerolls", () => {
    expect(() => new RerollFacesRule([1], { maxRerolls: 0 })).toThrow(RangeError);
  });
});
