import { describe, expect, it } from "vitest";
import { Speed, speed } from "./index.js";

describe("Speed", () => {
  it("defaults walk to zero and omits special movement modes", () => {
    const immobile = speed();
    expect(immobile).toBeInstanceOf(Speed);
    expect(immobile).toEqual({ walk: 0, hover: false });
    expect(immobile.burrow).toBeUndefined();
    expect(immobile.climb).toBeUndefined();
    expect(immobile.fly).toBeUndefined();
    expect(immobile.swim).toBeUndefined();
    expect(Object.isFrozen(immobile)).toBe(true);
  });
  it("constructs walking speed from a numeric shorthand", () => {
    expect(speed(30)).toEqual({ walk: 30, hover: false });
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
    const dragon = speed().withWalk(40).withBurrow(20).withClimb(40).withFly(80, true).withSwim(30);
    expect(dragon).toEqual({ walk: 40, burrow: 20, climb: 40, fly: 80, swim: 30, hover: true });
  });
  it("removes individual special speeds via without*", () => {
    const base = speed({ walk: 30, burrow: 10, climb: 20, fly: 50, swim: 30 });
    expect(base.withoutBurrow().burrow).toBeUndefined();
    expect(base.withoutClimb().climb).toBeUndefined();
    expect(base.withoutFly().fly).toBeUndefined();
    expect(base.withoutSwim().swim).toBeUndefined();
  });
  it("clears hover when removing fly speed via withoutFly", () => {
    const grounded = speed({ walk: 30, fly: 50, hover: true }).withoutFly();
    expect(grounded.fly).toBeUndefined();
    expect(grounded.hover).toBe(false);
    expect(grounded.walk).toBe(30);
  });
  it("preserves hover when setting fly speed to zero", () => {
    const zeroFly = speed({ walk: 30, fly: 50, hover: true }).withFly(0);
    expect(zeroFly.fly).toBe(0);
    expect(zeroFly.hover).toBe(true);
  });
  it("clears hover when withFly receives hover false", () => {
    const gliding = speed({ walk: 30, fly: 50, hover: true }).withFly(50, false);
    expect(gliding.fly).toBe(50);
    expect(gliding.hover).toBe(false);
  });
  it("allows constructing a zero fly speed with hover enabled", () => {
    expect(new Speed({ walk: 0, fly: 0, hover: true })).toEqual({ walk: 0, fly: 0, hover: true });
  });
  it("returns the same instance on no-op with* updates", () => {
    const base = speed({ walk: 30, burrow: 10, climb: 20, fly: 40, swim: 30, hover: true });
    expect(base.withWalk(30)).toBe(base);
    expect(base.withBurrow(10)).toBe(base);
    expect(base.withClimb(20)).toBe(base);
    expect(base.withFly(40)).toBe(base);
    expect(base.withFly(40, true)).toBe(base);
    expect(base.withSwim(30)).toBe(base);
  });
  it("returns the same instance on no-op without* updates", () => {
    const base = speed(30);
    expect(base.withoutBurrow()).toBe(base);
    expect(base.withoutClimb()).toBe(base);
    expect(base.withoutFly()).toBe(base);
    expect(base.withoutSwim()).toBe(base);
  });
  it("reduces present speeds uniformly clamped at zero while omitting absent modes", () => {
    const reduced = speed({ walk: 30, climb: 10, fly: 50, hover: true }).effective({ reduction: 15 });
    expect(reduced).toEqual({ walk: 15, climb: 0, fly: 35, hover: true });
    expect("burrow" in reduced).toBe(false);
    expect("swim" in reduced).toBe(false);
  });
  it("returns a frozen EffectiveSpeed object", () => {
    expect(Object.isFrozen(speed(30).effective())).toBe(true);
  });
  it("zeros all present speeds while preserving hover when zero is true", () => {
    const s = speed({ walk: 30, burrow: 10, climb: 20, fly: 50, swim: 30, hover: true });
    expect(s.effective({ zero: true })).toEqual({ walk: 0, burrow: 0, climb: 0, fly: 0, swim: 0, hover: true });
  });
  it("omits absent special modes when zero is true", () => {
    expect(speed({ walk: 30, fly: 50, hover: true }).effective({ zero: true })).toEqual({ walk: 0, fly: 0, hover: true });
  });
  it("returns unchanged effective speeds when options are omitted or reduction is -0", () => {
    const s = speed({ walk: 30, climb: 20 });
    expect(s.effective()).toEqual({ walk: 30, climb: 20, hover: false });
    expect(s.effective({ reduction: -0 })).toEqual({ walk: 30, climb: 20, hover: false });
  });
  it("round-trips through JSON serialization", () => {
    const original = speed({ walk: 30, fly: 50, hover: true, swim: 20 });
    const parsed = JSON.parse(JSON.stringify(original));
    expect("burrow" in parsed).toBe(false);
    expect(new Speed(parsed)).toEqual(original);
  });
  it("rejects hover without a fly speed", () => {
    expect(() => new Speed({ walk: 30, hover: true })).toThrow(RangeError);
  });
  it.each<[string, () => unknown]>([
    ["negative speed", () => speed(-5)],
    ["non-integer speed", () => new Speed({ fly: 30.5 })],
    ["NaN speed", () => speed(Number.NaN)],
    ["Infinity speed", () => new Speed({ walk: Number.POSITIVE_INFINITY })],
    ["negative reduction", () => speed(30).effective({ reduction: -5 })],
    ["non-integer reduction", () => speed(30).effective({ reduction: 1.5 })],
  ])("rejects %s", (_label, act) => {
    expect(act).toThrow(RangeError);
  });
});
