import { describe, expect, it } from "vitest";
import { Speed, speed } from "./index.js";

describe("Speed", () => {
  it("defaults all movement modes to zero", () => {
    const immobile = speed();
    expect(immobile).toBeInstanceOf(Speed);
    expect(immobile).toEqual({ walk: 0, burrow: 0, climb: 0, fly: 0, swim: 0, hover: false });
    expect(Object.isFrozen(immobile)).toBe(true);
  });

  it("constructs walking speed from a numeric shorthand", () => {
    const walk = speed(30);
    expect(walk.walk).toBe(30);
    expect(walk.fly).toBe(0);
  });

  it("normalizes negative zero speeds to positive zero", () => {
    const s = new Speed({ walk: -0, burrow: -0, climb: -0, fly: -0, swim: -0 });
    expect(Object.is(s.walk, 0)).toBe(true);
    expect(Object.is(s.burrow, 0)).toBe(true);
    expect(Object.is(s.climb, 0)).toBe(true);
    expect(Object.is(s.fly, 0)).toBe(true);
    expect(Object.is(s.swim, 0)).toBe(true);
  });

  it("updates individual speeds while preserving other fields", () => {
    const dragon = speed().withWalk(40).withBurrow(20).withClimb(40).withFly(80, { hover: true }).withSwim(30);
    expect(dragon).toEqual({ walk: 40, burrow: 20, climb: 40, fly: 80, swim: 30, hover: true });
  });

  it("returns the same instance on no-op updates", () => {
    const base = speed({ walk: 30, burrow: 10, climb: 20, fly: 40, swim: 30, hover: true });
    expect(base.withWalk(30)).toBe(base);
    expect(base.withBurrow(10)).toBe(base);
    expect(base.withClimb(20)).toBe(base);
    expect(base.withFly(40)).toBe(base);
    expect(base.withFly(40, { hover: true })).toBe(base);
    expect(base.withSwim(30)).toBe(base);
  });

  it("clears hover when fly speed is updated to zero", () => {
    const grounded = speed({ walk: 30, fly: 50, hover: true }).withFly(0);
    expect(grounded.fly).toBe(0);
    expect(grounded.hover).toBe(false);
  });

  it("clears hover explicitly while retaining a positive fly speed", () => {
    const hovering = speed({ walk: 30, fly: 50, hover: true });
    const gliding = hovering.withFly(50, { hover: false });
    expect(gliding).not.toBe(hovering);
    expect(gliding.fly).toBe(50);
    expect(gliding.hover).toBe(false);
  });

  it("reduces all positive speeds uniformly clamped at zero", () => {
    const s = speed({ walk: 30, burrow: 0, climb: 10, fly: 50, swim: 0, hover: true });
    const reduced = s.effective({ reduction: 15 });
    expect(reduced).toEqual({ walk: 15, burrow: 0, climb: 0, fly: 35, swim: 0, hover: true });
    expect(Object.isFrozen(reduced)).toBe(true);
  });

  it("zeros all speeds while preserving hover when zero is true", () => {
    const s = speed({ walk: 30, fly: 50, hover: true });
    expect(s.effective({ zero: true })).toEqual({ walk: 0, burrow: 0, climb: 0, fly: 0, swim: 0, hover: true });
  });

  it("returns unchanged effective speeds when options are omitted or reduction is -0", () => {
    const s = speed({ walk: 30, climb: 20 });
    expect(s.effective()).toEqual({ walk: 30, burrow: 0, climb: 20, fly: 0, swim: 0, hover: false });
    expect(s.effective({ reduction: -0 })).toEqual({ walk: 30, burrow: 0, climb: 20, fly: 0, swim: 0, hover: false });
  });

  it("round-trips through JSON serialization", () => {
    const original = speed({ walk: 30, fly: 50, hover: true, swim: 20 });
    expect(new Speed(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("rejects hover without a fly speed", () => {
    expect(() => new Speed({ walk: 30, hover: true })).toThrow(RangeError);
  });

  it("rejects enabling hover when setting fly speed to zero", () => {
    expect(() => speed(30).withFly(0, { hover: true })).toThrow(RangeError);
  });

  it("rejects negative speed values", () => {
    expect(() => speed(-5)).toThrow(RangeError);
  });

  it("rejects non-integer speed values", () => {
    expect(() => new Speed({ fly: 30.5 })).toThrow(RangeError);
  });

  it("rejects NaN speed values", () => {
    expect(() => speed(Number.NaN)).toThrow(RangeError);
  });

  it("rejects Infinity speed values", () => {
    expect(() => new Speed({ walk: Number.POSITIVE_INFINITY })).toThrow(RangeError);
  });

  it("rejects negative reduction in effective", () => {
    expect(() => speed(30).effective({ reduction: -5 })).toThrow(RangeError);
  });

  it("rejects non-integer reduction in effective", () => {
    expect(() => speed(30).effective({ reduction: 1.5 })).toThrow(RangeError);
  });
});
