import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver, RolledTargetOutcome } from "../d20-test/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import { SavingThrowProfile, SavingThrows, savingThrow, savingThrows } from "./index.js";

describe("SavingThrows.fromStatBlock", () => {
  it("returns the shared empty frozen SavingThrows instance for an empty map", () => {
    const saves = SavingThrows.fromStatBlock({
      abilities: abilityScores(),
      proficiencyBonus: new ProficiencyBonus(2),
      savingThrows: {},
    });

    expect(saves).toBe(savingThrows());
    expect(Object.isFrozen(saves)).toBe(true);
  });

  it("decomposes exact proficient saves and omits non-proficient zero-residual saves", () => {
    const saves = SavingThrows.fromStatBlock({
      abilities: abilityScores({
        [Ability.STR]: 27,
        [Ability.DEX]: 10,
        [Ability.CON]: 25,
        [Ability.INT]: 16,
        [Ability.WIS]: 13,
        [Ability.CHA]: 23,
      }),
      proficiencyBonus: new ProficiencyBonus(6),
      savingThrows: {
        [Ability.STR]: 8,
        [Ability.DEX]: 6,
        [Ability.WIS]: 7,
      },
    });

    expect(saves.proficiencies).toEqual([Ability.DEX, Ability.WIS]);
    expect(saves.flatBonuses).toEqual([]);
  });

  it("extracts positive and negative residual flat bonuses with default Stat Block source", async () => {
    const abilities = abilityScores({ [Ability.DEX]: 10, [Ability.CON]: 10, [Ability.WIS]: 10 });
    const pb = new ProficiencyBonus(3);
    const saves = SavingThrows.fromStatBlock({
      abilities,
      proficiencyBonus: pb,
      savingThrows: {
        [Ability.DEX]: 5,
        [Ability.CON]: 2,
        [Ability.WIS]: -1,
      },
    });

    expect(saves.proficiencies).toEqual([Ability.DEX]);
    expect(saves.flatBonuses).toEqual([
      { scope: Ability.DEX, value: 2, source: "Stat Block" },
      { scope: Ability.CON, value: 2, source: "Stat Block" },
      { scope: Ability.WIS, value: -1, source: "Stat Block" },
    ]);

    const profile = new SavingThrowProfile({ abilities, proficiencyBonus: pb, savingThrows: saves });
    const outcome = await new D20TestResolver(sequenceRng([10])).resolveAgainst(
      profile.d20Test(savingThrow(Ability.DEX)),
      15,
    );
    expect(outcome).toBeInstanceOf(RolledTargetOutcome);
    expect((outcome as RolledTargetOutcome).result.total).toBe(15);
  });

  it("never assigns proficiency when proficiencyBonus is 0", () => {
    const saves = SavingThrows.fromStatBlock({
      abilities: abilityScores({ [Ability.DEX]: 10 }),
      proficiencyBonus: new ProficiencyBonus(0),
      savingThrows: { [Ability.DEX]: 3 },
    });

    expect(saves.proficiencies).toEqual([]);
    expect(saves.flatBonuses).toEqual([{ scope: Ability.DEX, value: 3, source: "Stat Block" }]);
  });

  it("applies source precedence: per-entry spec source > init.source > Stat Block", () => {
    const saves = SavingThrows.fromStatBlock({
      abilities: abilityScores({ [Ability.STR]: 10, [Ability.DEX]: 10 }),
      proficiencyBonus: new ProficiencyBonus(2),
      source: "Dragon Trait",
      savingThrows: {
        [Ability.STR]: { bonus: 3, source: "Ring of Protection" },
        [Ability.DEX]: { bonus: 3 },
      },
    });

    expect(saves.proficiencies).toEqual([Ability.STR, Ability.DEX]);
    expect(saves.flatBonuses).toEqual([
      { scope: Ability.STR, value: 1, source: "Ring of Protection" },
      { scope: Ability.DEX, value: 1, source: "Dragon Trait" },
    ]);
  });

  it.each([
    ["non-integer bonus", { [Ability.STR]: 2.5 }],
    ["non-integer spec bonus", { [Ability.STR]: { bonus: Number.NaN } }],
  ])("throws RangeError for %s", (_label, map) => {
    expect(() =>
      SavingThrows.fromStatBlock({
        abilities: abilityScores(),
        proficiencyBonus: new ProficiencyBonus(2),
        savingThrows: map,
      }),
    ).toThrow(RangeError);
  });

  it("throws RangeError when stat block residual overflows JavaScript safe integer range", () => {
    expect(() =>
      SavingThrows.fromStatBlock({
        abilities: abilityScores({ [Ability.STR]: 1 }),
        proficiencyBonus: new ProficiencyBonus(0),
        savingThrows: { [Ability.STR]: Number.MAX_SAFE_INTEGER },
      }),
    ).toThrow(RangeError);
  });
});
