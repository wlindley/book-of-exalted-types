import { describe, expect, it } from "vitest";
import {
  ConcentrationDuration,
  INDEFINITE_DURATION,
  IndefiniteDuration,
  RestDuration,
  TimeDuration,
  TurnDuration,
  normalizeDuration,
  type Duration,
  type TimedEffect,
} from "./index.js";

describe("duration module and normalizeDuration", () => {
  it("normalizes omitted input to INDEFINITE_DURATION", () => {
    expect(normalizeDuration()).toBe(INDEFINITE_DURATION);
  });

  it("returns an existing Duration instance unchanged from normalizeDuration", () => {
    const duration = new TimeDuration(12);
    expect(normalizeDuration(duration)).toBe(duration);
  });

  it("normalizes a TimeDurationSpec shorthand to TimeDuration", () => {
    expect(normalizeDuration({ minutes: 1 })).toEqual(new TimeDuration(60));
  });

  it("round-trips IndefiniteDuration through JSON and normalizeDuration", () => {
    expect(normalizeDuration(JSON.parse(JSON.stringify(new IndefiniteDuration())))).toBe(INDEFINITE_DURATION);
  });

  it("round-trips TimeDuration through JSON and normalizeDuration", () => {
    const original = new TimeDuration({ rounds: 3 });
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(TimeDuration);
    expect(restored).toEqual(original);
  });

  it("round-trips TurnDuration through JSON and normalizeDuration", () => {
    const original = new TurnDuration("pc-1", "start", 2);
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(TurnDuration);
    expect(restored).toEqual(original);
  });

  it("round-trips RestDuration through JSON and normalizeDuration", () => {
    const original = new RestDuration("short");
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(RestDuration);
    expect(restored).toEqual(original);
  });

  it("round-trips ConcentrationDuration with effectId and cap through JSON and normalizeDuration", () => {
    const original = new ConcentrationDuration("wizard-1", { effectId: "bless", duration: { minutes: 1 } });
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(ConcentrationDuration);
    expect(restored).toEqual(original);
  });

  it("round-trips ConcentrationDuration without optional fields through JSON and normalizeDuration", () => {
    const original = new ConcentrationDuration("wizard-1");
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(ConcentrationDuration);
    expect(restored).toEqual(original);
  });

  it("supports TimedEffect structural typing with any Duration", () => {
    const duration: Duration = new TurnDuration("pc-1", "end");
    const entry: TimedEffect = { duration, source: "Sap", originId: "pc-1" };
    expect(entry.duration).toBe(duration);
    expect(entry.source).toBe("Sap");
    expect(entry.originId).toBe("pc-1");
  });
});
