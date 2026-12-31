import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import {
  Condition,
  ConditionResolver,
  applyCondition,
  conditions,
} from "../conditions/index.js";
import { DamageType } from "../damage/index.js";
import { DefenseResolver, damageDefenses, hitPoints } from "../defenses/index.js";
import { Armor, Shield, equipmentProficiencies } from "../equipment/index.js";
import {
  SavingThrowProfile,
  deathSaves,
  savingThrow,
  savingThrows,
} from "../saving-throws/index.js";
import { AbilityCheckProfile, Skill, skillCheck, skills } from "../skills/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  Creature,
  CreatureType,
  Sense,
  Size,
  creature,
  creatureType,
  loadout,
  senses,
  speed,
  type CreatureInit,
  type Damageable,
} from "./index.js";

function makeCreature(overrides: Partial<CreatureInit> = {}): Creature {
  return creature({
    id: "pc-1",
    name: "Valeros",
    abilities: abilityScores(),
    proficiencyBonus: new ProficiencyBonus(2),
    hitPoints: hitPoints(20),
    ...overrides,
  });
}

describe("Creature", () => {
  it("applies SRD defaults for optional fields", () => {
    const hero = makeCreature();
    expect(hero).toBeInstanceOf(Creature);
    expect(hero.size).toBe(Size.MEDIUM);
    expect(hero.type).toBe(CreatureType.HUMANOID);
    expect(hero.tags).toEqual([]);
    expect(hero.skills).toEqual(skills());
    expect(hero.savingThrows).toEqual(savingThrows());
    expect(hero.damageDefenses).toEqual(damageDefenses());
    expect(hero.deathSaves).toEqual(deathSaves());
    expect(hero.conditions).toEqual(conditions());
  });

  it("trims whitespace from id", () => {
    expect(makeCreature({ id: "  pc-1  " }).id).toBe("pc-1");
  });

  it("trims whitespace from name", () => {
    expect(makeCreature({ name: "  Valeros  " }).name).toBe("Valeros");
  });

  it("normalizes creature type", () => {
    expect(makeCreature({ type: creatureType("  Fey ") }).type).toBe(CreatureType.FEY);
  });

  it("normalizes deduplicated tags in declaration order", () => {
    const goblin = makeCreature({ tags: ["  Goblinoid ", "shapechanger", "goblinoid"] });
    expect(goblin.tags).toEqual(["goblinoid", "shapechanger"]);
    expect(Object.isFrozen(goblin.tags)).toBe(true);
  });

  it("derives unarmored armor class from Dexterity modifier", () => {
    const hero = makeCreature({ abilities: abilityScores({ [Ability.DEX]: 14 }) });
    expect(hero.armorClass).toBe(12);
  });

  it("freezes the constructed instance", () => {
    expect(Object.isFrozen(makeCreature())).toBe(true);
  });

  it("satisfies AbilityCheckSubject with AbilityCheckProfile", () => {
    const hero = makeCreature({
      abilities: abilityScores({ [Ability.STR]: 16 }),
      proficiencyBonus: new ProficiencyBonus(2),
      skills: skills().withProficiency(Skill.ATHLETICS),
    });
    const test = new AbilityCheckProfile(hero).d20Test(skillCheck(Skill.ATHLETICS));
    expect(test.context.skill).toBe(Skill.ATHLETICS);
    expect(test.modifiers).toEqual([
      { kind: "flat", value: 3, source: Ability.STR },
      { kind: "flat", value: 2, source: "Proficiency" },
    ]);
  });

  it("satisfies SavingThrowSubject with SavingThrowProfile", () => {
    const hero = makeCreature({
      abilities: abilityScores({ [Ability.CON]: 14 }),
      proficiencyBonus: new ProficiencyBonus(2),
      savingThrows: savingThrows().withProficiency(Ability.CON),
    });
    const test = new SavingThrowProfile(hero).d20Test(savingThrow(Ability.CON));
    expect(test.context.proficient).toBe(true);
    expect(test.modifiers).toEqual([
      { kind: "flat", value: 2, source: Ability.CON },
      { kind: "flat", value: 2, source: "Proficiency" },
    ]);
  });

  it("satisfies Damageable with DefenseResolver", async () => {
    const hero: Damageable = makeCreature({
      hitPoints: hitPoints(28),
      damageDefenses: damageDefenses().withResistance(DamageType.FIRE),
    });
    const res = await new DefenseResolver().resolveDamage(hero, flatDamage(10, DamageType.FIRE));
    expect(res.next.current).toBe(23);
  });

  it("satisfies ConditionSubject with ConditionResolver", async () => {
    const hero = makeCreature();
    const transition = await new ConditionResolver().resolve(hero, applyCondition(Condition.PRONE));
    expect(transition.next.has(Condition.PRONE)).toBe(true);
  });

  it("serializes enumerable state via JSON.stringify", () => {
    const hero = makeCreature({
      id: "pc-1",
      name: "Valeros",
      size: Size.SMALL,
      type: CreatureType.FEY,
      tags: ["goblinoid"],
      abilities: abilityScores({ [Ability.STR]: 16 }),
      proficiencyBonus: new ProficiencyBonus(3),
      hitPoints: hitPoints(28),
    });
    const json = JSON.parse(JSON.stringify(hero));
    expect(json.id).toBe("pc-1");
    expect(json.name).toBe("Valeros");
    expect(json.size).toBe("small");
    expect(json.type).toBe("fey");
    expect(json.tags).toEqual(["goblinoid"]);
    expect(json.abilities.strength).toBe(16);
    expect(json.proficiencyBonus.value).toBe(3);
    expect(json.hitPoints.baseMax).toBe(28);
  });

  it("rejects an empty id", () => {
    expect(() => makeCreature({ id: "   " })).toThrow(RangeError);
  });

  it("rejects an empty name", () => {
    expect(() => makeCreature({ name: "" })).toThrow(RangeError);
  });

  it("defaults speed to 30 feet walking", () => {
    expect(makeCreature().speed).toEqual(speed(30));
  });

  it("reduces effectiveSpeed by Exhaustion penalty across present movement modes", () => {
    const hero = makeCreature({
      speed: speed({ walk: 30, fly: 50, hover: true }),
      conditions: conditions().increaseExhaustionBy(2),
    });
    expect(hero.effectiveSpeed).toEqual({ walk: 20, fly: 40, hover: true });
  });

  it("zeros effectiveSpeed while preserving hover when Grappled", () => {
    const specter = makeCreature({
      speed: speed({ walk: 30, fly: 50, hover: true }),
      conditions: conditions().withCondition(Condition.GRAPPLED),
    });
    expect(specter.effectiveSpeed).toEqual({ walk: 0, fly: 0, hover: true });
  });

  it("defaults senses to empty", () => {
    expect(makeCreature().senses).toBe(senses());
  });

  it("preserves configured senses", () => {
    const hero = makeCreature({ senses: senses().with(Sense.DARKVISION, 60) });
    expect(hero.senses.rangeOf(Sense.DARKVISION)).toBe(60);
  });

  it("defaults loadout to empty", () => {
    expect(makeCreature().loadout).toBe(loadout());
  });

  it("derives armorClass breakdown from loadout", () => {
    const fighter = makeCreature({
      abilities: abilityScores({ [Ability.STR]: 16, [Ability.DEX]: 12 }),
      loadout: loadout({
        armor: Armor.CHAIN_MAIL,
        shield: Shield.STANDARD,
        proficiencies: equipmentProficiencies().withShieldTraining(),
      }),
    });
    expect(fighter.armorClass).toBe(18);
    expect(fighter.armorClassBreakdown.source).toBe("Chain Mail");
  });

  it("combines heavy armor speed penalty with Exhaustion on effectiveSpeed", () => {
    const weakFighter = makeCreature({
      abilities: abilityScores({ [Ability.STR]: 10 }),
      speed: speed(30),
      loadout: loadout({ armor: Armor.CHAIN_MAIL }),
      conditions: conditions().increaseExhaustionBy(1),
    });
    expect(weakFighter.armorSpeedPenalty).toBe(10);
    expect(weakFighter.effectiveSpeed.walk).toBe(15);
  });

  it("rejects an empty tag", () => {
    expect(() => makeCreature({ tags: ["  "] })).toThrow(RangeError);
  });
});
