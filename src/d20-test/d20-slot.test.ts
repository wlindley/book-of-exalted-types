import { describe, expect, it } from "vitest";
import {
  D20RollSlot,
  InitialD20Step,
  ReplacedD20Step,
  RerollD20Step,
} from "./d20-slot.js";

describe("D20RollStep and D20RollSlot", () => {
  it("tracks initial roll without reroll or replacement flags", () => {
    const slot = new D20RollSlot([new InitialD20Step(12)]);
    expect(slot.value).toBe(12);
    expect(slot.initialValue).toBe(12);
    expect(slot.wasRerolled).toBe(false);
    expect(slot.wasReplaced).toBe(false);
    expect(slot.steps).toHaveLength(1);
  });

  it("records reroll history with optional source label", () => {
    const original = new D20RollSlot([new InitialD20Step(1)]);
    const rerolled = original.withStep(new RerollD20Step(15, "Halfling Luck"));
    expect(original.value).toBe(1);
    expect(rerolled.initialValue).toBe(1);
    expect(rerolled.value).toBe(15);
    expect(rerolled.wasRerolled).toBe(true);
    expect(rerolled.wasReplaced).toBe(false);
    expect(rerolled.steps[1]?.source).toBe("Halfling Luck");
  });

  it("records replacement history with optional source label", () => {
    const slot = new D20RollSlot([new ReplacedD20Step(18, "Portent")]);
    expect(slot.value).toBe(18);
    expect(slot.wasRerolled).toBe(false);
    expect(slot.wasReplaced).toBe(true);
    expect(slot.steps[0]?.source).toBe("Portent");
  });

  it("rejects empty steps", () => {
    expect(() => new D20RollSlot([])).toThrow(RangeError);
  });

  it("rejects initial step face below 1", () => {
    expect(() => new InitialD20Step(0)).toThrow(RangeError);
  });

  it("rejects reroll step face above 20", () => {
    expect(() => new RerollD20Step(21)).toThrow(RangeError);
  });

  it("rejects non-integer replacement step face", () => {
    expect(() => new ReplacedD20Step(1.5)).toThrow(RangeError);
  });
});
