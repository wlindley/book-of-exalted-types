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

  it("preserves an explicit HitPoints instance", () => {
    const hp = hitPoints(22, { current: 15, zeroHpRule: ZeroHpRule.DEATH_SAVES });
    expect(statBlock({ hitPoints: hp }).hitPoints).toBe(hp);
  });

  it("auto-grants equipment proficiencies for listed gear", () => {
    const goblin = statBlock({
      armorClass: 15, abilities: abilityScores({ [Ability.DEX]: 15 }),
      armor: Armor.LEATHER, shield: Shield.STANDARD,
      weapons: [Weapon.SCIMITAR], tools: [Tool.THIEVES_TOOLS],
    });
    expect(goblin.loadout.proficiencies.hasArmorTraining(Armor.LEATHER)).toBe(true);
    expect(goblin.loadout.proficiencies.shields).toBe(true);
    expect(goblin.loadout.proficiencies.isProficientWithWeapon(Weapon.SCIMITAR)).toBe(true);
    expect(goblin.loadout.proficiencies.hasToolProficiency(Tool.THIEVES_TOOLS)).toBe(true);
  });

  it("adds no synthetic AC entries when listed armor and shield match armorClass", () => {
    const goblin = statBlock({
      armorClass: 15, abilities: abilityScores({ [Ability.DEX]: 15 }),
      armor: Armor.LEATHER, shield: Shield.STANDARD,
    });
    expect(goblin.armorClass).toBe(15);
    expect(goblin.loadout.armorClassFormulas).toEqual([]);
    expect(goblin.loadout.armorClassBonuses).toEqual([]);
  });

  it("decomposes stat block skills into proficiency tiers", () => {
    const goblin = statBlock({
      abilities: abilityScores({ [Ability.DEX]: 15 }),
      proficiencyBonus: ProficiencyBonus.fromCR(0.25),
      skills: { [Skill.STEALTH]: 6 }, source: "Goblin",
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
      savingThrows: { [Ability.DEX]: 6 }, source: "Dragon",
    });
    expect(new SavingThrowProfile(dragon).d20Test(savingThrow(Ability.DEX)).context.proficient).toBe(true);
  });

  it("preserves provided damageDefenses", () => {
    const defenses = damageDefenses().withImmunity(DamageType.FIRE);
    expect(statBlock({ damageDefenses: defenses }).damageDefenses).toBe(defenses);
  });

  it("applies conditionImmunities", () => {
    const construct = statBlock({ conditionImmunities: [Condition.POISONED, Condition.EXHAUSTION] });
    expect(construct.conditions.isImmuneTo(Condition.POISONED)).toBe(true);
    expect(construct.conditions.isImmuneTo(Condition.EXHAUSTION)).toBe(true);
  });

  it("synthesizes a Natural Armor formula for unarmored monsters above base AC", () => {
    const dragon = statBlock({ armorClass: 19, abilities: abilityScores({ [Ability.DEX]: 10 }) });
    expect(dragon.armorClass).toBe(19);
    expect(dragon.armorClassBreakdown.source).toBe("Natural Armor");
    expect(dragon.loadout.armorClassFormulas[0]?.allowsShield).toBe(true);
  });
  it("synthesizes Natural Armor allowing shields when an unarmored monster carries a shield", () => {
    const lizardfolk = statBlock({ armorClass: 15, abilities: abilityScores({ [Ability.DEX]: 10 }), shield: Shield.STANDARD });
    expect(lizardfolk.armorClass).toBe(15);
    expect(lizardfolk.loadout.armorClassFormulas).toEqual([{ label: "Natural Armor", base: 13, abilities: [Ability.DEX], requiresUnarmored: true, allowsShield: true }]);
    expect(lizardfolk.withLoadout(lizardfolk.loadout.withoutShield()).armorClass).toBe(13);
  });
  it("adds a residual AC bonus instead of Natural Armor when an explicit formula is supplied", () => {
    const monk = statBlock({
      armorClass: 18, abilities: abilityScores({ [Ability.DEX]: 14, [Ability.WIS]: 16 }), shield: Shield.STANDARD,
      armorClassFormulas: [{ label: "Unarmored", base: 10, abilities: [Ability.DEX, Ability.WIS], requiresUnarmored: true, allowsShield: false }],
    });
    expect(monk.armorClass).toBe(18);
    expect(monk.armorClassBreakdown.source).toBe("Unarmored");
    expect(monk.loadout.armorClassBonuses).toEqual([{ value: 3, source: "Stat Block" }]);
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
  it("adds a negative residual AC bonus when unarmored AC is below base AC", () => {
    const ooze = statBlock({ armorClass: 8, abilities: abilityScores({ [Ability.DEX]: 14 }) });
    expect(ooze.loadout.armorClassBonuses).toEqual([{ value: -4, source: "Stat Block" }]);
  });
  it("supports zero armorClass via a negative residual AC bonus", () => {
    const zeroAc = statBlock({ armorClass: 0, abilities: abilityScores({ [Ability.DEX]: 16 }), source: "Custom" });
    expect(zeroAc.armorClass).toBe(0);
    expect(zeroAc.loadout.armorClassBonuses).toEqual([{ value: -13, source: "Custom" }]);
  });
  it("reconciles armorClass against caller-supplied formulas and flat bonuses", () => {
    const mage = statBlock({
      armorClass: 16, abilities: abilityScores({ [Ability.DEX]: 14 }),
      armorClassFormulas: [{ label: "Mage Armor", base: 13, abilities: [Ability.DEX], requiresUnarmored: true }],
      armorClassBonuses: [{ value: 1, source: "Ring" }],
    });
    expect(mage.armorClass).toBe(16);
    expect(mage.loadout.armorClassBonuses).toEqual([{ value: 1, source: "Ring" }]);
  });
  it("passes through optional tags, speed, and senses", () => {
    const scout = statBlock({ tags: ["elf"], speed: speed(35), senses: senses().with(Sense.DARKVISION, 60) });
    expect(scout.tags).toEqual(["elf"]);
    expect(scout.speed.walk).toBe(35);
    expect(scout.senses.rangeOf(Sense.DARKVISION)).toBe(60);
  });
  it("rejects negative armorClass", () => {
    expect(() => statBlock({ armorClass: -1 })).toThrow(RangeError);
  });
});
