import { describe, expect, it } from "vitest";
import { ALL_ABILITIES, Ability } from "./index.js";

describe("Ability and ALL_ABILITIES", () => {
  it("maps short enum keys to full lowercase ability names", () => {
    expect(Ability.STR).toBe("strength");
    expect(Ability.DEX).toBe("dexterity");
    expect(Ability.CON).toBe("constitution");
    expect(Ability.INT).toBe("intelligence");
    expect(Ability.WIS).toBe("wisdom");
    expect(Ability.CHA).toBe("charisma");
  });

  it("exposes all 6 SRD 5.2.1 abilities in canonical order", () => {
    expect(ALL_ABILITIES).toEqual([
      Ability.STR,
      Ability.DEX,
      Ability.CON,
      Ability.INT,
      Ability.WIS,
      Ability.CHA,
    ]);
  });

  it("freezes ALL_ABILITIES", () => {
    expect(Object.isFrozen(ALL_ABILITIES)).toBe(true);
  });
});
