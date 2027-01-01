import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver, d20Test } from "../d20-test/index.js";
import { SavingThrowProfile, savingThrow, savingThrows } from "../saving-throws/index.js";
import { Skill, skillCheck } from "../skills/index.js";
import { abilityCheckProfile } from "../testing/ability-check.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  Armor,
  ArmorCategory,
  Weapon,
  equipmentD20Interceptor,
  equipmentProficiencies,
  type EquipmentD20Snapshot,
} from "./index.js";

describe("equipmentD20Interceptor", () => {
  it("imposes Disadvantage on Dexterity (Stealth) checks when wearing noisy armor", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 10 } });
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([17, 4]));
    resolver.register(equipmentD20Interceptor());
    const check = profile.d20Test(skillCheck(Skill.STEALTH));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: check.context,
        armor: Armor.CHAIN_MAIL,
        proficiencies: equipmentProficiencies().withArmorTraining(ArmorCategory.HEAVY),
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(4);
  });

  it("does not impose armor Stealth Disadvantage on non-Dexterity Stealth checks", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.CHA]: 10 } });
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([17, 4]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const check = profile.d20Test(skillCheck(Skill.STEALTH, Ability.CHA));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: check.context,
        armor: Armor.CHAIN_MAIL,
        proficiencies: equipmentProficiencies().withArmorTraining(ArmorCategory.HEAVY),
      }),
    );
    expect(result.slots).toHaveLength(1);
    expect(result.total).toBe(17);
  });

  it("imposes Disadvantage on Strength ability checks when lacking armor training", async () => {
    const profile = abilityCheckProfile();
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([18, 5]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const check = profile.d20Test(skillCheck(Skill.ATHLETICS));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: check.context,
        armor: Armor.LEATHER,
        proficiencies: equipmentProficiencies(),
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(5);
  });

  it("imposes Disadvantage on Dexterity ability checks when lacking armor training", async () => {
    const profile = abilityCheckProfile();
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([16, 3]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const check = profile.d20Test(skillCheck(Skill.ACROBATICS));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: check.context,
        armor: Armor.LEATHER,
        proficiencies: equipmentProficiencies(),
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(3);
  });

  it("imposes Disadvantage on Strength saving throws when lacking armor training", async () => {
    const saves = new SavingThrowProfile({
      abilities: abilityScores(),
      proficiencyBonus: new ProficiencyBonus(2),
      savingThrows: savingThrows(),
    });
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([17, 4]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const strSave = saves.d20Test(savingThrow(Ability.STR));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: strSave.context,
        armor: Armor.LEATHER,
        proficiencies: equipmentProficiencies(),
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(4);
  });

  it("imposes Disadvantage on Dexterity saving throws when lacking armor training", async () => {
    const saves = new SavingThrowProfile({
      abilities: abilityScores(),
      proficiencyBonus: new ProficiencyBonus(2),
      savingThrows: savingThrows(),
    });
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([17, 4]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const dexSave = saves.d20Test(savingThrow(Ability.DEX));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: dexSave.context,
        armor: Armor.LEATHER,
        proficiencies: equipmentProficiencies(),
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(4);
  });

  it("does not impose armor training Disadvantage on CON, INT, WIS, or CHA saving throws", async () => {
    const saves = new SavingThrowProfile({
      abilities: abilityScores(),
      proficiencyBonus: new ProficiencyBonus(2),
      savingThrows: savingThrows(),
    });
    for (const ability of [Ability.CON, Ability.INT, Ability.WIS, Ability.CHA]) {
      const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([17, 4]));
      resolver.register(equipmentD20Interceptor((ctx) => ctx));
      const save = saves.d20Test(savingThrow(ability));
      const result = await resolver.resolve(
        d20Test<EquipmentD20Snapshot>({
          test: save.context,
          armor: Armor.LEATHER,
          proficiencies: equipmentProficiencies(),
        }),
      );
      expect(result.slots).toHaveLength(1);
      expect(result.total).toBe(17);
    }
  });

  it("imposes Disadvantage on Heavy melee weapon attacks when Strength is below 13", async () => {
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([19, 6]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: { kind: "attack-roll", ability: Ability.STR },
        abilities: abilityScores({ [Ability.STR]: 12 }),
        weapon: Weapon.GREATSWORD,
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(6);
  });

  it("imposes Disadvantage on Heavy ranged weapon attacks when Dexterity is below 13", async () => {
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([19, 7]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: { kind: "attack-roll", ability: Ability.DEX },
        abilities: abilityScores({ [Ability.DEX]: 12 }),
        weapon: Weapon.LONGBOW,
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(7);
  });

  it("imposes Disadvantage on STR attack rolls when lacking armor training", async () => {
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([18, 5]));
    resolver.register(equipmentD20Interceptor((ctx) => ctx));
    const result = await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: { kind: "attack-roll", ability: Ability.STR },
        armor: Armor.LEATHER,
        proficiencies: equipmentProficiencies(),
      }),
    );
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(5);
  });

  it("no-ops when snapshot extractor returns undefined", async () => {
    const resolver = new D20TestResolver(sequenceRng([15]));
    resolver.register(equipmentD20Interceptor(() => undefined));
    const result = await resolver.resolve(d20Test());
    expect(result.slots).toHaveLength(1);
    expect(result.total).toBe(15);
  });

  it("respects priority ordering between higher and lower priority interceptors", async () => {
    const order: string[] = [];
    const resolver = new D20TestResolver<EquipmentD20Snapshot>(sequenceRng([15]));
    resolver.register({ priority: 20, beforeRoll: () => { order.push("high"); } });
    resolver.register(
      equipmentD20Interceptor(
        (ctx) => {
          order.push("equipment");
          return ctx;
        },
        { priority: 10 },
      ),
    );
    resolver.register({ priority: 5, beforeRoll: () => { order.push("low"); } });
    await resolver.resolve(
      d20Test<EquipmentD20Snapshot>({
        test: { kind: "attack-roll", ability: Ability.STR },
      }),
    );
    expect(order).toEqual(["high", "equipment", "low"]);
  });

  it("rejects non-finite priority eagerly when creating the interceptor", () => {
    expect(() => equipmentD20Interceptor({ priority: Number.NaN })).toThrow(RangeError);
  });
});
