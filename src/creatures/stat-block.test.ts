import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { Condition } from "../conditions/index.js";
import { DamageType } from "../damage/index.js";
import { ZeroHpRule, damageDefenses, hitPoints } from "../defenses/index.js";
import { Armor, Shield, Tool, Weapon } from "../equipment/index.js";
import { SavingThrowProfile, savingThrow } from "../saving-throws/index.js";
import { AbilityCheckProfile, Skill, skillCheck } from "../skills/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { Creature, CreatureType, Sense, Size, senses, speed, type CreatureStatBlockInit } from "./index.js";

function statBlock(overrides: Partial<CreatureStatBlockInit> = {}): Creature {
  return Creature.fromStatBlock({
    id: "m-1", name: "Monster", size: Size.MEDIUM, type: CreatureType.BEAST,
    armorClass: 10, hitPoints: 10, abilities: abilityScores(),
    proficiencyBonus: ProficiencyBonus.fromCR(0.25),
    ...overrides,
  });
}

describe("Creature.fromStatBlock", () => {
  it("defaults numeric hitPoints to INSTANT_DEATH", () => {
    const goblin = statBlock({ hitPoints: 10 });
    expect(goblin.hitPoints.max).toBe(10);
    expect(goblin.hitPoints.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
  });

  it("auto-grants equipment proficiencies for listed gear without synthetic AC bonuses on exact match", () => {
    const goblin = statBlock({
      armorClass: 15, abilities: abilityScores({ [Ability.DEX]: 15 }),
      armor: Armor.LEATHER, shield: Shield.STANDARD,
      weapons: [Weapon.SCIMITAR], tools: [Tool.THIEVES_TOOLS],
    });
    expect(goblin.armorClass).toBe(15);
    expect(goblin.loadout.armorClassFormulas).toEqual([]);
    expect(goblin.loadout.armorClassBonuses).toEqual([]);
    expect(goblin.loadout.proficiencies.hasArmorTraining(Armor.LEATHER)).toBe(true);
    expect(goblin.loadout.proficiencies.shields).toBe(true);
    expect(goblin.loadout.proficiencies.isProficientWithWeapon(Weapon.SCIMITAR)).toBe(true);
    expect(goblin.loadout.proficiencies.hasToolProficiency(Tool.THIEVES_TOOLS)).toBe(true);
    expect(goblin.withLoadout(goblin.loadout.withoutShield()).armorClass).toBe(13);
  });

  it("decomposes stat block skills into proficiency tiers", () => {
    const goblin = statBlock({
      abilities: abilityScores({ [Ability.DEX]: 15 }),
      proficiencyBonus: ProficiencyBonus.fromCR(0.25),
      skills: { [Skill.STEALTH]: 6 },
      source: "Goblin",
    });
    expect(new AbilityCheckProfile(goblin).d20Test(skillCheck(Skill.STEALTH)).modifiers).toEqual([
      { kind: "flat", value: 2, source: Ability.DEX },
      { kind: "flat", value: 4, source: "Expertise" },
    ]);
  });

  it("decomposes stat block saving throws into save proficiencies", () => {
    const dragon = statBlock({
      abilities: abilityScores({ [Ability.DEX]: 10 }),
      proficiencyBonus: ProficiencyBonus.fromCR(17),
      savingThrows: { [Ability.DEX]: 6 },
      damageDefenses: damageDefenses().withImmunity(DamageType.FIRE),
      source: "Dragon",
    });
    expect(new SavingThrowProfile(dragon).d20Test(savingThrow(Ability.DEX)).context.proficient).toBe(true);
    expect(dragon.damageDefenses.immunities).toHaveLength(1);
  });

  it("synthesizes a Natural Armor formula for unarmored monsters above base AC", () => {
    const dragon = statBlock({ armorClass: 19, abilities: abilityScores({ [Ability.DEX]: 10 }) });
    expect(dragon.armorClass).toBe(19);
    expect(dragon.armorClassBreakdown.source).toBe("Natural Armor");
    expect(dragon.withLoadout(dragon.loadout.withArmor(Armor.PLATE)).armorClass).toBe(18);
  });

  it("keeps allowsShield false on synthesized Natural Armor when a no-shield formula wins with a shield", () => {
    const monk = statBlock({
      armorClass: 18, abilities: abilityScores({ [Ability.DEX]: 14, [Ability.WIS]: 16 }),
      shield: Shield.STANDARD,
      armorClassFormulas: [{ label: "Unarmored", base: 10, abilities: [Ability.DEX, Ability.WIS], requiresUnarmored: true, allowsShield: false }],
    });
    expect(monk.armorClass).toBe(18);
  });

  it("adds a positive residual AC bonus when armored stat block exceeds armor AC", () => {
    const knight = statBlock({ armorClass: 20, armorClassSource: "Blessing", armor: Armor.PLATE });
    expect(knight.armorClass).toBe(20);
    expect(knight.loadout.armorClassBonuses).toEqual([{ value: 2, source: "Blessing" }]);
  });

  it("adds a negative residual AC bonus when armored stat block is below armor AC", () => {
    const rusted = statBlock({ armorClass: 16, armor: Armor.PLATE, source: "Corroded" });
    expect(rusted.armorClass).toBe(16);
    expect(rusted.loadout.armorClassBonuses).toEqual([{ value: -2, source: "Corroded" }]);
  });

  it("adds a negative residual AC bonus when unarmored AC is below base AC or Dexterity modifier", () => {
    const ooze = statBlock({ armorClass: 8, abilities: abilityScores({ [Ability.DEX]: 14 }) });
    const zeroAc = statBlock({ armorClass: 0, abilities: abilityScores({ [Ability.DEX]: 16 }), source: "Custom" });
    expect(ooze.loadout.armorClassBonuses).toEqual([{ value: -4, source: "Stat Block" }]);
    expect(zeroAc.armorClass).toBe(0);
    expect(zeroAc.loadout.armorClassBonuses).toEqual([{ value: -13, source: "Custom" }]);
  });

  it("applies conditionImmunities alongside explicit HitPoints, speed, senses, tags, bonuses", () => {
    const hp = hitPoints(22, { current: 15, zeroHpRule: ZeroHpRule.DEATH_SAVES });
    const mage = statBlock({
      tags: ["wizard"], armorClass: 16, hitPoints: hp,
      abilities: abilityScores({ [Ability.DEX]: 14 }),
      speed: speed(35), senses: senses().with(Sense.DARKVISION, 60),
      conditionImmunities: [Condition.POISONED, Condition.EXHAUSTION],
      armorClassFormulas: [{ label: "Mage Armor", base: 13, abilities: [Ability.DEX], requiresUnarmored: true }],
      armorClassBonuses: [{ value: 1, source: "Ring" }],
    });
    expect(mage.hitPoints).toBe(hp);
    expect(mage.tags).toEqual(["wizard"]);
    expect(mage.speed.walk).toBe(35);
    expect(mage.senses.rangeOf(Sense.DARKVISION)).toBe(60);
    expect(mage.armorClass).toBe(16);
    expect(mage.conditions.isImmuneTo(Condition.POISONED)).toBe(true);
    expect(mage.conditions.isImmuneTo(Condition.EXHAUSTION)).toBe(true);
  });

  it("rejects negative armorClass", () => {
    expect(() => statBlock({ armorClass: -1 })).toThrow(RangeError);
  });
});
