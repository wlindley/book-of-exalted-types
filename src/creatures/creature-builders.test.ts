import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { Conditions } from "../conditions/index.js";
import { DamageDefenses, HitPoints, hitPoints } from "../defenses/index.js";
import { DeathSaves, SavingThrows } from "../saving-throws/index.js";
import { Skills } from "../skills/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import {
  Creature,
  CreatureType,
  Loadout,
  Senses,
  Size,
  creature,
  creatureType,
  speed,
  type CreatureInit,
} from "./index.js";

function makeHero(overrides: Partial<CreatureInit> = {}): Creature {
  return creature({
    id: "pc-1",
    name: "Valeros",
    abilities: abilityScores(),
    proficiencyBonus: new ProficiencyBonus(2),
    hitPoints: hitPoints(28),
    ...overrides,
  });
}

describe("Creature builders", () => {
  it("preserves all other fields when updating a field", () => {
    const base = makeHero({ size: Size.MEDIUM, type: CreatureType.HUMANOID, tags: ["human"] });
    const renamed = base.withName("Seelah");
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
  });

  it("trims whitespace when updating name", () => {
    expect(makeHero({ name: "Valeros" }).withName("  Seelah ").name).toBe("Seelah");
  });

  it("returns the same instance when withName receives the current trimmed name", () => {
    const base = makeHero({ name: "Valeros" });
    expect(base.withName("  Valeros  ")).toBe(base);
  });

  it("rejects an empty name in withName", () => {
    expect(() => makeHero().withName("   ")).toThrow(RangeError);
  });

  it("updates size", () => {
    expect(makeHero({ size: Size.MEDIUM }).withSize(Size.LARGE).size).toBe(Size.LARGE);
  });

  it("returns the same instance when withSize receives the current size", () => {
    const base = makeHero({ size: Size.MEDIUM });
    expect(base.withSize(Size.MEDIUM)).toBe(base);
  });

  it("updates normalized creature type", () => {
    expect(makeHero({ type: CreatureType.HUMANOID }).withType(creatureType("  Fey ")).type).toBe(
      CreatureType.FEY,
    );
  });

  it("returns the same instance when withType receives the current type", () => {
    const base = makeHero({ type: CreatureType.HUMANOID });
    expect(base.withType(CreatureType.HUMANOID)).toBe(base);
  });

  it("updates normalized tags from an array", () => {
    expect(makeHero({ tags: ["human"] }).withTags(["  Elf ", "elf", "fey"]).tags).toEqual([
      "elf",
      "fey",
    ]);
  });

  it("accepts a single tag string in withTags", () => {
    expect(makeHero().withTags("  Shapechanger ").tags).toEqual(["shapechanger"]);
  });

  it("clears tags when withTags receives an empty array", () => {
    expect(makeHero({ tags: ["human"] }).withTags([]).tags).toEqual([]);
  });

  it("returns the same instance when withTags receives equivalent normalized tags", () => {
    const base = makeHero({ tags: ["human"] });
    expect(base.withTags(["  HUMAN ", "human"])).toBe(base);
    expect(base.withTags("HUMAN")).toBe(base);
  });

  it("rejects an empty tag in withTags", () => {
    expect(() => makeHero().withTags(["  "])).toThrow(RangeError);
  });

  it("updates abilities", () => {
    const next = abilityScores({ [Ability.STR]: 18 });
    expect(makeHero().withAbilities(next).abilities).toBe(next);
  });
  it("returns the same instance when withAbilities is unchanged", () => {
    const base = makeHero();
    expect(base.withAbilities(base.abilities)).toBe(base);
  });

  it("updates proficiencyBonus", () => {
    const next = new ProficiencyBonus(3);
    expect(makeHero().withProficiencyBonus(next).proficiencyBonus).toBe(next);
  });
  it("returns the same instance when withProficiencyBonus is unchanged", () => {
    const base = makeHero();
    expect(base.withProficiencyBonus(base.proficiencyBonus)).toBe(base);
  });

  it("updates skills", () => {
    const next = new Skills({});
    expect(makeHero().withSkills(next).skills).toBe(next);
  });
  it("returns the same instance when withSkills is unchanged", () => {
    const base = makeHero();
    expect(base.withSkills(base.skills)).toBe(base);
  });

  it("updates savingThrows", () => {
    const next = new SavingThrows({});
    expect(makeHero().withSavingThrows(next).savingThrows).toBe(next);
  });
  it("returns the same instance when withSavingThrows is unchanged", () => {
    const base = makeHero();
    expect(base.withSavingThrows(base.savingThrows)).toBe(base);
  });

  it("updates hitPoints", () => {
    const next = new HitPoints({ baseMax: 15 });
    expect(makeHero().withHitPoints(next).hitPoints).toBe(next);
  });
  it("returns the same instance when withHitPoints is unchanged", () => {
    const base = makeHero();
    expect(base.withHitPoints(base.hitPoints)).toBe(base);
  });

  it("updates damageDefenses", () => {
    const next = new DamageDefenses({});
    expect(makeHero().withDamageDefenses(next).damageDefenses).toBe(next);
  });
  it("returns the same instance when withDamageDefenses is unchanged", () => {
    const base = makeHero();
    expect(base.withDamageDefenses(base.damageDefenses)).toBe(base);
  });

  it("updates deathSaves", () => {
    const next = new DeathSaves({});
    expect(makeHero().withDeathSaves(next).deathSaves).toBe(next);
  });
  it("returns the same instance when withDeathSaves is unchanged", () => {
    const base = makeHero();
    expect(base.withDeathSaves(base.deathSaves)).toBe(base);
  });

  it("updates conditions", () => {
    const next = new Conditions({});
    expect(makeHero().withConditions(next).conditions).toBe(next);
  });
  it("returns the same instance when withConditions is unchanged", () => {
    const base = makeHero();
    expect(base.withConditions(base.conditions)).toBe(base);
  });

  it("updates speed", () => {
    const next = speed(40);
    expect(makeHero().withSpeed(next).speed).toBe(next);
  });
  it("returns the same instance when withSpeed is unchanged", () => {
    const base = makeHero();
    expect(base.withSpeed(base.speed)).toBe(base);
  });

  it("updates senses", () => {
    const next = new Senses({});
    expect(makeHero().withSenses(next).senses).toBe(next);
  });
  it("returns the same instance when withSenses is unchanged", () => {
    const base = makeHero();
    expect(base.withSenses(base.senses)).toBe(base);
  });

  it("updates loadout", () => {
    const next = new Loadout({});
    expect(makeHero().withLoadout(next).loadout).toBe(next);
  });
  it("returns the same instance when withLoadout is unchanged", () => {
    const base = makeHero();
    expect(base.withLoadout(base.loadout)).toBe(base);
  });
});
