import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { Condition, conditions } from "../conditions/index.js";
import { DamageType } from "../damage/index.js";
import { damageDefenses, hitPoints } from "../defenses/index.js";
import { Armor } from "../equipment/index.js";
import { deathSaves, savingThrows } from "../saving-throws/index.js";
import { Skill, skills } from "../skills/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  CreatureType,
  Sense,
  Size,
  creature,
  creatureType,
  loadout,
  senses,
  speed,
} from "./index.js";

function sampleHero() {
  return creature({
    id: "pc-1",
    name: "Valeros",
    size: Size.MEDIUM,
    type: CreatureType.HUMANOID,
    tags: ["human"],
    abilities: abilityScores({ [Ability.STR]: 16 }),
    proficiencyBonus: new ProficiencyBonus(2),
    skills: skills().withProficiency(Skill.ATHLETICS),
    savingThrows: savingThrows().withProficiency(Ability.STR),
    hitPoints: hitPoints(28),
    damageDefenses: damageDefenses().withResistance(DamageType.COLD),
    deathSaves: deathSaves(),
    conditions: conditions(),
    speed: speed(30),
    senses: senses().with(Sense.DARKVISION, 60),
    loadout: loadout({ armor: Armor.CHAIN_MAIL }),
  });
}

describe("Creature builders", () => {
  it("updates name while preserving all other fields", () => {
    const base = sampleHero();
    const renamed = base.withName("  Seelah ");
    expect(renamed.name).toBe("Seelah");
    expect(renamed.id).toBe(base.id);
    expect(renamed.size).toBe(base.size);
    expect(renamed.type).toBe(base.type);
    expect(renamed.tags).toEqual(base.tags);
    expect(renamed.abilities).toBe(base.abilities);
    expect(renamed.proficiencyBonus).toBe(base.proficiencyBonus);
    expect(renamed.skills).toBe(base.skills);
    expect(renamed.savingThrows).toBe(base.savingThrows);
    expect(renamed.hitPoints).toBe(base.hitPoints);
    expect(renamed.damageDefenses).toBe(base.damageDefenses);
    expect(renamed.deathSaves).toBe(base.deathSaves);
    expect(renamed.conditions).toBe(base.conditions);
    expect(renamed.speed).toBe(base.speed);
    expect(renamed.senses).toBe(base.senses);
    expect(renamed.loadout).toBe(base.loadout);
    expect(base.withName("  Valeros  ")).toBe(base);
  });

  it("rejects an empty name in withName", () => {
    expect(() => sampleHero().withName("   ")).toThrow(RangeError);
  });

  it("updates size while returning same instance on no-op", () => {
    const base = sampleHero();
    const large = base.withSize(Size.LARGE);
    expect(large.size).toBe(Size.LARGE);
    expect(large.name).toBe(base.name);
    expect(base.withSize(Size.MEDIUM)).toBe(base);
  });

  it("updates normalized creature type while returning same instance on no-op", () => {
    const base = sampleHero();
    const fey = base.withType(creatureType("  Fey "));
    expect(fey.type).toBe(CreatureType.FEY);
    expect(base.withType(CreatureType.HUMANOID)).toBe(base);
  });

  it("updates normalized tags while returning same instance on no-op", () => {
    const base = sampleHero();
    const tagged = base.withTags(["  Elf ", "elf", "fey"]);
    expect(tagged.tags).toEqual(["elf", "fey"]);
    expect(base.withTags(["  HUMAN ", "human"])).toBe(base);
    expect(base.withTags([]).tags).toEqual([]);
  });

  it("rejects an empty tag in withTags", () => {
    expect(() => sampleHero().withTags(["  "])).toThrow(RangeError);
  });

  it("updates abilities while returning same instance on no-op", () => {
    const base = sampleHero();
    const stronger = base.abilities.with(Ability.STR, 18);
    expect(base.withAbilities(stronger).abilities).toBe(stronger);
    expect(base.withAbilities(base.abilities)).toBe(base);
  });

  it("updates proficiencyBonus while returning same instance on no-op", () => {
    const base = sampleHero();
    const pb3 = new ProficiencyBonus(3);
    expect(base.withProficiencyBonus(pb3).proficiencyBonus).toBe(pb3);
    expect(base.withProficiencyBonus(base.proficiencyBonus)).toBe(base);
  });

  it("updates skills while returning same instance on no-op", () => {
    const base = sampleHero();
    const next = base.skills.withProficiency(Skill.PERCEPTION);
    expect(base.withSkills(next).skills).toBe(next);
    expect(base.withSkills(base.skills)).toBe(base);
  });

  it("updates savingThrows while returning same instance on no-op", () => {
    const base = sampleHero();
    const next = base.savingThrows.withProficiency(Ability.CON);
    expect(base.withSavingThrows(next).savingThrows).toBe(next);
    expect(base.withSavingThrows(base.savingThrows)).toBe(base);
  });

  it("updates hitPoints while returning same instance on no-op", () => {
    const base = sampleHero();
    const wounded = hitPoints(28, { current: 15 });
    expect(base.withHitPoints(wounded).hitPoints).toBe(wounded);
    expect(base.withHitPoints(base.hitPoints)).toBe(base);
  });

  it("updates damageDefenses while returning same instance on no-op", () => {
    const base = sampleHero();
    const next = base.damageDefenses.withImmunity(DamageType.FIRE);
    expect(base.withDamageDefenses(next).damageDefenses).toBe(next);
    expect(base.withDamageDefenses(base.damageDefenses)).toBe(base);
  });

  it("updates deathSaves while returning same instance on no-op", () => {
    const base = sampleHero();
    const next = base.deathSaves.stabilize();
    expect(base.withDeathSaves(next).deathSaves).toBe(next);
    expect(base.withDeathSaves(base.deathSaves)).toBe(base);
  });

  it("updates conditions while returning same instance on no-op", () => {
    const base = sampleHero();
    const next = base.conditions.withCondition(Condition.PRONE);
    expect(base.withConditions(next).conditions).toBe(next);
    expect(base.withConditions(base.conditions)).toBe(base);
  });

  it("updates speed while returning same instance on no-op", () => {
    const base = sampleHero();
    const fast = speed(40);
    expect(base.withSpeed(fast).speed).toBe(fast);
    expect(base.withSpeed(base.speed)).toBe(base);
  });

  it("updates senses while returning same instance on no-op", () => {
    const base = sampleHero();
    const keen = base.senses.with(Sense.TRUESIGHT, 30);
    expect(base.withSenses(keen).senses).toBe(keen);
    expect(base.withSenses(base.senses)).toBe(base);
  });

  it("updates loadout while returning same instance on no-op", () => {
    const base = sampleHero();
    const next = base.loadout.withoutArmor();
    expect(base.withLoadout(next).loadout).toBe(next);
    expect(base.withLoadout(base.loadout)).toBe(base);
  });
});
