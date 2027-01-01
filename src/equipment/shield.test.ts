import { describe, expect, it } from "vitest";
import { Shield } from "./index.js";

describe("Shield", () => {
  it("provides the standard SRD 5.2.1 shield preset", () => {
    expect(Shield.STANDARD.id).toBe("shield");
    expect(Shield.STANDARD.name).toBe("Shield");
    expect(Shield.STANDARD.acBonus).toBe(2);
    expect(Shield.STANDARD.weightLb).toBe(6);
    expect(Shield.STANDARD.costCp).toBe(1000);
  });

  it("exposes a frozen Shield.SRD_ALL preset list containing Shield.STANDARD", () => {
    expect(Object.isFrozen(Shield.SRD_ALL)).toBe(true);
    expect(Shield.SRD_ALL).toEqual([Shield.STANDARD]);
  });

  it("constructs a custom magical shield", () => {
    const shield = new Shield({
      id: "  Shield-Plus-1 ",
      name: "+1 Shield",
      acBonus: 3,
      weightLb: 6,
    });
    expect(shield.id).toBe("shield-plus-1");
    expect(shield.name).toBe("+1 Shield");
    expect(shield.acBonus).toBe(3);
    expect(shield.weightLb).toBe(6);
    expect(shield.costCp).toBeUndefined();
  });

  it("freezes constructed Shield instances", () => {
    expect(Object.isFrozen(Shield.STANDARD)).toBe(true);
  });

  it("round-trips through JSON serialization", () => {
    const json = JSON.parse(JSON.stringify(Shield.STANDARD));
    expect(new Shield(json)).toEqual(Shield.STANDARD);
  });

  it("rejects an empty id", () => {
    expect(() => new Shield({ id: " ", name: "Shield", acBonus: 2, weightLb: 6 })).toThrow(RangeError);
  });

  it("rejects an empty name", () => {
    expect(() => new Shield({ id: "shield", name: "", acBonus: 2, weightLb: 6 })).toThrow(RangeError);
  });

  it("rejects a non-positive acBonus", () => {
    expect(() => new Shield({ id: "shield", name: "Shield", acBonus: 0, weightLb: 6 })).toThrow(RangeError);
  });

  it("rejects a negative weightLb", () => {
    expect(() => new Shield({ id: "shield", name: "Shield", acBonus: 2, weightLb: -0.5 })).toThrow(RangeError);
  });

  it("rejects a negative costCp", () => {
    expect(() => new Shield({ id: "shield", name: "Shield", acBonus: 2, weightLb: 6, costCp: -10 })).toThrow(
      RangeError,
    );
  });
});
