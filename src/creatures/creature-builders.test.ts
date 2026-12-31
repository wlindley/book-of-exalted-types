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

  function refCase<T>(
    name: string,
    makeNext: () => T,
    apply: (c: Creature, next: T) => Creature,
    read: (c: Creature) => T,
  ): readonly [string, (base: Creature) => void, (base: Creature) => void] {
    return [
      name,
      (base) => {
        const next = makeNext();
        const updated = apply(base, next);
        expect(updated).not.toBe(base);
        expect(read(updated)).toBe(next);
      },
      (base) => {
        expect(apply(base, read(base))).toBe(base);
      },
    ];
  }

  const referenceCases = [
    refCase("abilities", () => abilityScores({ [Ability.STR]: 18 }), (c, v) => c.withAbilities(v), (c) => c.abilities),
    refCase("proficiencyBonus", () => new ProficiencyBonus(3), (c, v) => c.withProficiencyBonus(v), (c) => c.proficiencyBonus),
    refCase("skills", () => new Skills(), (c, v) => c.withSkills(v), (c) => c.skills),
    refCase("savingThrows", () => new SavingThrows(), (c, v) => c.withSavingThrows(v), (c) => c.savingThrows),
    refCase("hitPoints", () => new HitPoints({ baseMax: 15 }), (c, v) => c.withHitPoints(v), (c) => c.hitPoints),
    refCase("damageDefenses", () => new DamageDefenses(), (c, v) => c.withDamageDefenses(v), (c) => c.damageDefenses),
    refCase("deathSaves", () => new DeathSaves(), (c, v) => c.withDeathSaves(v), (c) => c.deathSaves),
    refCase("conditions", () => new Conditions(), (c, v) => c.withConditions(v), (c) => c.conditions),
    refCase("speed", () => speed(40), (c, v) => c.withSpeed(v), (c) => c.speed),
    refCase("senses", () => new Senses(), (c, v) => c.withSenses(v), (c) => c.senses),
    refCase("loadout", () => new Loadout(), (c, v) => c.withLoadout(v), (c) => c.loadout),
  ] as const;

  it.each(referenceCases)("updates %s immutably", (_name, assertUpdate) => {
    assertUpdate(makeHero());
  });

  it.each(referenceCases)("returns the same instance when %s is unchanged", (_name, _assertUpdate, assertNoOp) => {
    assertNoOp(makeHero());
  });
});
