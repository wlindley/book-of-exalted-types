import { describe, expect, it } from "vitest";
import { ConcentrationDuration, RestDuration, RestExpiry, TurnDuration, TurnPhase } from "./index.js";

describe("TurnDuration, RestDuration, and ConcentrationDuration", () => {
  it("rejects blank actorId on TurnDuration", () => {
    expect(() => new TurnDuration("   ", TurnPhase.END)).toThrow(RangeError);
  });

  it("rejects zero turnsRemaining on TurnDuration", () => {
    expect(() => new TurnDuration("monk-1", TurnPhase.END, 0)).toThrow(RangeError);
  });

  it("trims actorId on TurnDuration constructor", () => {
    expect(new TurnDuration("  monk-1  ", TurnPhase.END).actorId).toBe("monk-1");
  });

  it("trims actorId when matching TurnDuration.advanceTurn", () => {
    expect(new TurnDuration("monk-1", TurnPhase.END).advanceTurn("  monk-1  ", TurnPhase.END)).toBeUndefined();
  });

  it("rejects blank actorId on TurnDuration.advanceTurn", () => {
    expect(() => new TurnDuration("monk-1", TurnPhase.END).advanceTurn("   ", TurnPhase.END)).toThrow(RangeError);
  });

  it("rejects blank actorId on RestDuration.advanceTurn", () => {
    expect(() => new RestDuration(RestExpiry.SHORT).advanceTurn("   ", TurnPhase.END)).toThrow(RangeError);
  });

  it("rejects blank casterId on RestDuration.endConcentration", () => {
    expect(() => new RestDuration(RestExpiry.SHORT).endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on RestDuration.endConcentration", () => {
    expect(() => new RestDuration(RestExpiry.SHORT).endConcentration("wizard-1", "   ")).toThrow(RangeError);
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
