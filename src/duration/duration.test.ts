import { describe, expect, it } from "vitest";
import {
  ALL_DURATION_KINDS,
  ALL_REST_EXPIRIES,
  ALL_REST_TYPES,
  ALL_TURN_PHASES,
  ConcentrationDuration,
  DurationKind,
  INDEFINITE_DURATION,
  IndefiniteDuration,
  RestDuration,
  RestExpiry,
  RestType,
  TimeDuration,
  TurnDuration,
  TurnPhase,
  normalizeDuration,
  type Duration,
  type TimedEffect,
} from "./index.js";

describe("duration module enums and normalizeDuration", () => {
  it("exports frozen ALL_DURATION_KINDS in expected order", () => {
    expect(Object.isFrozen(ALL_DURATION_KINDS)).toBe(true);
    expect(ALL_DURATION_KINDS).toEqual([
      DurationKind.INDEFINITE,
      DurationKind.TIME,
      DurationKind.UNTIL_TURN,
      DurationKind.REST,
      DurationKind.CONCENTRATION,
    ]);
  });

  it("exports frozen ALL_TURN_PHASES", () => {
    expect(Object.isFrozen(ALL_TURN_PHASES)).toBe(true);
    expect(ALL_TURN_PHASES).toEqual([TurnPhase.START, TurnPhase.END]);
  });

  it("exports frozen ALL_REST_TYPES", () => {
    expect(Object.isFrozen(ALL_REST_TYPES)).toBe(true);
    expect(ALL_REST_TYPES).toEqual([RestType.SHORT, RestType.LONG]);
  });

  it("exports frozen ALL_REST_EXPIRIES", () => {
    expect(Object.isFrozen(ALL_REST_EXPIRIES)).toBe(true);
    expect(ALL_REST_EXPIRIES).toEqual([RestExpiry.SHORT, RestExpiry.LONG, RestExpiry.ANY]);
  });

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
    const restored = normalizeDuration(JSON.parse(JSON.stringify(new IndefiniteDuration())));
    expect(restored).toBe(INDEFINITE_DURATION);
    expect(restored.kind).toBe(DurationKind.INDEFINITE);
  });

  it("round-trips TimeDuration through JSON and normalizeDuration", () => {
    const original = new TimeDuration({ rounds: 3 });
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(TimeDuration);
    expect(restored).toEqual(original);
    expect(restored.kind).toBe(DurationKind.TIME);
  });

  it("round-trips TurnDuration through JSON and normalizeDuration", () => {
    const original = new TurnDuration("pc-1", TurnPhase.START, 2);
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(TurnDuration);
    expect(restored).toEqual(original);
    expect(restored.kind).toBe(DurationKind.UNTIL_TURN);
  });

  it("round-trips RestDuration through JSON and normalizeDuration", () => {
    const original = new RestDuration(RestExpiry.SHORT);
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(RestDuration);
    expect(restored).toEqual(original);
    expect(restored.kind).toBe(DurationKind.REST);
  });

  it("round-trips ConcentrationDuration with effectId and cap through JSON and normalizeDuration", () => {
    const original = new ConcentrationDuration("wizard-1", { effectId: "bless", duration: { minutes: 1 } });
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(ConcentrationDuration);
    expect(restored).toEqual(original);
    expect(restored.kind).toBe(DurationKind.CONCENTRATION);
  });

  it("round-trips ConcentrationDuration without optional fields through JSON and normalizeDuration", () => {
    const original = new ConcentrationDuration("wizard-1");
    const restored = normalizeDuration(JSON.parse(JSON.stringify(original)));
    expect(restored).toBeInstanceOf(ConcentrationDuration);
    expect(restored).toEqual(original);
  });

  it("supports TimedEffect structural typing with any Duration", () => {
    const duration: Duration = new TurnDuration("pc-1", TurnPhase.END);
    const entry: TimedEffect = { duration, source: "Sap", originId: "pc-1" };
    expect(entry.duration).toBe(duration);
    expect(entry.source).toBe("Sap");
    expect(entry.originId).toBe("pc-1");
  });
});
