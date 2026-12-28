import { describe, expect, it } from "vitest";
import { DeathSaveStatus, DeathSaves, deathSaves, type DeathSavesInit } from "./index.js";

describe("DeathSaves state tracker", () => {
  it("returns the same empty frozen DYING 0/0 instance from deathSaves()", () => {
    const empty = deathSaves();
    expect(empty).toBe(deathSaves());
    expect(Object.isFrozen(empty)).toBe(true);
    expect(empty.status).toBe(DeathSaveStatus.DYING);
    expect(empty.successes).toBe(0);
    expect(empty.failures).toBe(0);
  });

  it("defaults DEAD failures to 3 while preserving recorded successes", () => {
    const dead = new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 2 });
    expect(Object.isFrozen(dead)).toBe(true);
    expect(dead.status).toBe(DeathSaveStatus.DEAD);
    expect(dead.successes).toBe(2);
    expect(dead.failures).toBe(3);
  });

  it("transitions DYING to STABLE 0/0 via stabilize()", () => {
    const stabilized = new DeathSaves({ successes: 1, failures: 2 }).stabilize();
    expect(Object.isFrozen(stabilized)).toBe(true);
    expect(stabilized.status).toBe(DeathSaveStatus.STABLE);
    expect(stabilized.successes).toBe(0);
    expect(stabilized.failures).toBe(0);
  });

  it("returns the same frozen instance when stabilize() is called on STABLE", () => {
    const stable = deathSaves().stabilize();
    expect(Object.isFrozen(stable)).toBe(true);
    expect(stable.stabilize()).toBe(stable);
  });

  it("throws RangeError when stabilize() is called on DEAD", () => {
    const dead = new DeathSaves({ status: DeathSaveStatus.DEAD });
    expect(() => dead.stabilize()).toThrow(RangeError);
  });

  it("resets non-empty DeathSaves state to DYING 0/0", () => {
    const reset = new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 2 }).reset();
    expect(reset).toBe(deathSaves());
  });

  it("returns the same frozen instance when reset() is called on DYING 0/0", () => {
    const empty = deathSaves();
    expect(Object.isFrozen(empty)).toBe(true);
    expect(empty.reset()).toBe(empty);
  });

  it("normalizes -0 tallies to +0", () => {
    const dying = new DeathSaves({ successes: -0, failures: -0 });
    expect(Object.is(dying.successes, 0)).toBe(true);
    expect(Object.is(dying.failures, 0)).toBe(true);
  });

  it("round-trips DeathSaves cleanly through JSON serialization", () => {
    const original = new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 2 });
    const parsed = JSON.parse(JSON.stringify(original)) as DeathSavesInit;
    expect(new DeathSaves(parsed)).toEqual(original);
  });

  it.each([
    ["dying successes > 2", { status: DeathSaveStatus.DYING, successes: 3 }],
    ["dying failures > 2", { status: DeathSaveStatus.DYING, failures: 3 }],
    ["stable non-zero successes", { status: DeathSaveStatus.STABLE, successes: 1 }],
    ["stable non-zero failures", { status: DeathSaveStatus.STABLE, failures: 1 }],
    ["dead failures != 3", { status: DeathSaveStatus.DEAD, failures: 2 }],
    ["dead successes > 2", { status: DeathSaveStatus.DEAD, successes: 3, failures: 3 }],
  ])("throws RangeError for invalid DeathSaves state: %s", (_label, init) => {
    expect(() => new DeathSaves(init)).toThrow(RangeError);
  });
});
