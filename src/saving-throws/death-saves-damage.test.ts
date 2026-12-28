import { describe, expect, it } from "vitest";
import { DeathSaveStatus, DeathSaves, type DeathSaveDamageOptions } from "./index.js";

describe("DeathSaves.applyDamage", () => {
  it("adds 1 failure for normal damage while DYING", () => {
    const damaged = new DeathSaves({ successes: 1, failures: 0 }).applyDamage();
    expect(damaged).toEqual(
      new DeathSaves({ status: DeathSaveStatus.DYING, successes: 1, failures: 1 }),
    );
  });

  it("adds 2 failures for critical hit damage while DYING", () => {
    const options: DeathSaveDamageOptions = { critical: true };
    const damaged = new DeathSaves({ successes: 1, failures: 0 }).applyDamage(options);
    expect(damaged).toEqual(
      new DeathSaves({ status: DeathSaveStatus.DYING, successes: 1, failures: 2 }),
    );
  });

  it("transitions to DEAD when normal damage reaches 3 failures", () => {
    const dead = new DeathSaves({ successes: 2, failures: 2 }).applyDamage();
    expect(dead).toEqual(
      new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 2, failures: 3 }),
    );
  });

  it("transitions to DEAD and clamps failures at 3 when critical damage exceeds 3 failures", () => {
    const dead = new DeathSaves({ successes: 1, failures: 2 }).applyDamage({ critical: true });
    expect(dead).toEqual(
      new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 1, failures: 3 }),
    );
  });

  it("breaks STABLE back to DYING with 1 failure on normal damage", () => {
    const stable = new DeathSaves({ status: DeathSaveStatus.STABLE });
    expect(stable.applyDamage()).toEqual(
      new DeathSaves({ status: DeathSaveStatus.DYING, successes: 0, failures: 1 }),
    );
  });

  it("breaks STABLE back to DYING with 2 failures on critical damage", () => {
    const stable = new DeathSaves({ status: DeathSaveStatus.STABLE });
    expect(stable.applyDamage({ critical: true })).toEqual(
      new DeathSaves({ status: DeathSaveStatus.DYING, successes: 0, failures: 2 }),
    );
  });

  it("returns the same frozen instance when normal damage is applied to DEAD", () => {
    const dead = new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 1 });
    expect(Object.isFrozen(dead)).toBe(true);
    expect(dead.applyDamage()).toBe(dead);
  });

  it("returns the same frozen instance when critical damage is applied to DEAD", () => {
    const dead = new DeathSaves({ status: DeathSaveStatus.DEAD, successes: 1 });
    expect(Object.isFrozen(dead)).toBe(true);
    expect(dead.applyDamage({ critical: true })).toBe(dead);
  });
});
