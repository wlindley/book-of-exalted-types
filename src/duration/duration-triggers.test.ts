import { describe, expect, it } from "vitest";
import { ConcentrationDuration, RestDuration, TurnDuration } from "./index.js";

describe("TurnDuration, RestDuration, and ConcentrationDuration", () => {
  it("rejects blank actorId on TurnDuration", () => {
    expect(() => new TurnDuration("   ", "end")).toThrow(RangeError);
  });

  it("rejects zero turnsRemaining on TurnDuration", () => {
    expect(() => new TurnDuration("monk-1", "end", 0)).toThrow(RangeError);
  });

  it("trims actorId on TurnDuration constructor", () => {
    expect(new TurnDuration("  monk-1  ", "end").actorId).toBe("monk-1");
  });

  it("trims actorId when matching TurnDuration.advanceTurn", () => {
    expect(new TurnDuration("monk-1", "end").advanceTurn("  monk-1  ", "end")).toBeUndefined();
  });

  it("rejects blank actorId on TurnDuration.advanceTurn", () => {
    expect(() => new TurnDuration("monk-1", "end").advanceTurn("   ", "end")).toThrow(RangeError);
  });

  it("rejects blank actorId on RestDuration.advanceTurn", () => {
    expect(() => new RestDuration("short").advanceTurn("   ", "end")).toThrow(RangeError);
  });

  it("rejects blank casterId on RestDuration.endConcentration", () => {
    expect(() => new RestDuration("short").endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on RestDuration.endConcentration", () => {
    expect(() => new RestDuration("short").endConcentration("wizard-1", "   ")).toThrow(RangeError);
  });

  it("returns the same ConcentrationDuration when advanceTime receives 0", () => {
    const capped = new ConcentrationDuration("wizard-1", { duration: { rounds: 2 } });
    expect(capped.advanceTime(0)).toBe(capped);
  });

  it("rejects negative seconds on ConcentrationDuration.advanceTime", () => {
    expect(() => new ConcentrationDuration("wizard-1", { duration: 12 }).advanceTime(-1)).toThrow(RangeError);
  });

  it("rejects blank casterId on ConcentrationDuration", () => {
    expect(() => new ConcentrationDuration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on ConcentrationDuration", () => {
    expect(() => new ConcentrationDuration("wizard-1", { effectId: "  " })).toThrow(RangeError);
  });

  it("trims casterId on ConcentrationDuration constructor", () => {
    expect(new ConcentrationDuration("  wizard-1  ").casterId).toBe("wizard-1");
  });

  it("trims effectId on ConcentrationDuration constructor", () => {
    expect(new ConcentrationDuration("wizard-1", { effectId: "  fear  " }).effectId).toBe("fear");
  });

  it("rejects blank casterId on ConcentrationDuration.endConcentration", () => {
    expect(() => new ConcentrationDuration("wizard-1").endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on ConcentrationDuration.endConcentration", () => {
    expect(() => new ConcentrationDuration("wizard-1").endConcentration("wizard-1", "  ")).toThrow(RangeError);
  });

  it("trims casterId when matching ConcentrationDuration.endConcentration", () => {
    expect(new ConcentrationDuration("wizard-1").endConcentration("  wizard-1  ")).toBeUndefined();
  });

  it("trims effectId when matching ConcentrationDuration.endConcentration", () => {
    const duration = new ConcentrationDuration("wizard-1", { effectId: "fear" });
    expect(duration.endConcentration("wizard-1", "  fear  ")).toBeUndefined();
  });
});
