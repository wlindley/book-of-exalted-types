import { describe, expect, it } from "vitest";
import { Ability, PartialAbilityScores } from "../abilities/index.js";
import { DamageType } from "../damage/index.js";
import { DefenseResolver, ZeroHpRule, hitPoints, objectDefenses } from "../defenses/index.js";
import { SavingThrowProfile, savingThrow } from "../saving-throws/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import { GameObject, Sense, Size, gameObject, senses, type Damageable, type GameObjectInit } from "./index.js";

function makeDoor(overrides: Partial<GameObjectInit> = {}): GameObject {
  return gameObject({ id: "door-1", name: "Oak Door", size: Size.LARGE, armorClass: 15, hitPoints: 27, ...overrides });
}

describe("GameObject", () => {
  it("stores trimmed identity, size, armorClass, and numeric HitPoints", () => {
    const door = gameObject({ id: "  door-1 ", name: "  Oak Door ", size: Size.LARGE, armorClass: 15, hitPoints: 27 });
    expect(door).toBeInstanceOf(GameObject);
    expect(door.id).toBe("door-1");
    expect(door.name).toBe("Oak Door");
    expect(door.size).toBe(Size.LARGE);
    expect(door.armorClass).toBe(15);
    expect(door.hitPoints.max).toBe(27);
    expect(Object.isFrozen(door)).toBe(true);
  });
  it("applies SRD defaults for inanimate objects", () => {
    const door = makeDoor();
    expect(door.hitPoints.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
    expect(door.damageDefenses).toBe(objectDefenses());
    expect(door.abilities).toBeUndefined();
    expect(door.senses).toBeUndefined();
    expect(door.isDestroyed).toBe(false);
  });
  it("satisfies Damageable with DefenseResolver including damage threshold", async () => {
    const wall: Damageable = makeDoor({ hitPoints: 27, damageDefenses: objectDefenses().withDamageThreshold(15, "Stone Masonry") });
    const resolver = new DefenseResolver();
    expect((await resolver.resolveDamage(wall, flatDamage(20, DamageType.POISON))).defended.total).toBe(0);
    expect((await resolver.resolveDamage(wall, flatDamage(14, DamageType.BLUDGEONING))).defended.thresholdBlocked).toBe(true);
    expect((await resolver.resolveDamage(wall, flatDamage(20, DamageType.BLUDGEONING))).next.current).toBe(7);
  });
  it("auto-fails saving throws when abilities are absent", () => {
    const test = new SavingThrowProfile(makeDoor()).d20Test(savingThrow(Ability.DEX));
    expect(test.forcedOutcome?.succeeded).toBe(false);
    expect(test.forcedOutcome?.source).toBe("No dexterity score");
  });
  it("rolls saving throws for present mental abilities on sentient items", () => {
    const sword = makeDoor({ abilities: new PartialAbilityScores({ [Ability.CHA]: 19 }) });
    const chaSave = new SavingThrowProfile(sword).d20Test(savingThrow(Ability.CHA));
    expect(chaSave.forcedOutcome).toBeUndefined();
    expect(chaSave.modifiers).toEqual([{ kind: "flat", value: 4, source: Ability.CHA }]);
  });
  it("auto-fails physical saving throws on sentient items", () => {
    const sword = makeDoor({ abilities: new PartialAbilityScores({ [Ability.CHA]: 19 }) });
    expect(new SavingThrowProfile(sword).d20Test(savingThrow(Ability.STR)).forcedOutcome?.succeeded).toBe(false);
  });
  it("stores optional senses for sentient items", () => {
    const sword = makeDoor({ senses: senses().with(Sense.DARKVISION, 120) });
    expect(sword.senses?.rangeOf(Sense.DARKVISION)).toBe(120);
  });
  it("reports isDestroyed when hitPoints current reaches zero", () => {
    const broken = makeDoor({ hitPoints: hitPoints(2, { current: 0, zeroHpRule: ZeroHpRule.INSTANT_DEATH }) });
    expect(broken.isDestroyed).toBe(true);
  });

  it("updates name while preserving other fields", () => {
    const renamed = makeDoor({ name: "Oak Door", size: Size.LARGE }).withName("Iron Door");
    expect(renamed.name).toBe("Iron Door");
    expect(renamed.size).toBe(Size.LARGE);
  });
  it("updates size", () => {
    expect(makeDoor({ size: Size.LARGE }).withSize(Size.HUGE).size).toBe(Size.HUGE);
  });
  it("updates armorClass", () => {
    expect(makeDoor({ armorClass: 15 }).withArmorClass(19).armorClass).toBe(19);
  });
  it("normalizes -0 to +0 in withArmorClass", () => {
    expect(Object.is(makeDoor({ armorClass: 15 }).withArmorClass(-0).armorClass, 0)).toBe(true);
  });
  it("updates hitPoints", () => {
    const next = hitPoints(40, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    expect(makeDoor().withHitPoints(next).hitPoints).toBe(next);
  });
  it("updates damageDefenses", () => {
    const next = objectDefenses().withDamageThreshold(10);
    expect(makeDoor().withDamageDefenses(next).damageDefenses).toBe(next);
  });
  it("sets and clears optional abilities", () => {
    const mental = new PartialAbilityScores({ [Ability.CHA]: 16 });
    const sentient = makeDoor().withAbilities(mental);
    expect(sentient.abilities).toBe(mental);
    expect(sentient.withoutAbilities().abilities).toBeUndefined();
  });
  it("sets and clears optional senses", () => {
    const dark = senses().with(Sense.DARKVISION, 60);
    const sentient = makeDoor().withSenses(dark);
    expect(sentient.senses).toBe(dark);
    expect(sentient.withoutSenses().senses).toBeUndefined();
  });

  it("returns the same instance when withName receives the current trimmed name", () => {
    const door = makeDoor({ name: "Oak Door" });
    expect(door.withName("  Oak Door  ")).toBe(door);
  });
  it("returns the same instance when withSize receives the current size", () => {
    const door = makeDoor({ size: Size.LARGE });
    expect(door.withSize(Size.LARGE)).toBe(door);
  });
  it("returns the same instance when withArmorClass receives the current armorClass", () => {
    const door = makeDoor({ armorClass: 15 });
    expect(door.withArmorClass(15)).toBe(door);
  });
  it("returns the same instance when withHitPoints receives the current HitPoints", () => {
    const door = makeDoor();
    expect(door.withHitPoints(door.hitPoints)).toBe(door);
  });
  it("returns the same instance when withDamageDefenses receives the current DamageDefenses", () => {
    const door = makeDoor();
    expect(door.withDamageDefenses(door.damageDefenses)).toBe(door);
  });
  it("returns the same instance when withAbilities receives the current abilities", () => {
    const abilities = new PartialAbilityScores({ [Ability.CHA]: 16 });
    const sentient = makeDoor({ abilities });
    expect(sentient.withAbilities(abilities)).toBe(sentient);
  });
  it("returns the same instance when withoutAbilities is called without abilities", () => {
    const plain = makeDoor();
    expect(plain.withoutAbilities()).toBe(plain);
  });
  it("returns the same instance when withSenses receives the current senses", () => {
    const dark = senses().with(Sense.DARKVISION, 60);
    const sentient = makeDoor({ senses: dark });
    expect(sentient.withSenses(dark)).toBe(sentient);
  });
  it("returns the same instance when withoutSenses is called without senses", () => {
    const plain = makeDoor();
    expect(plain.withoutSenses()).toBe(plain);
  });
  it("serializes inanimate objects omitting absent optional fields via JSON.stringify", () => {
    const door = makeDoor({ armorClass: -0 });
    const json = JSON.parse(JSON.stringify(door));
    expect(json.id).toBe("door-1");
    expect(Object.is(door.armorClass, 0)).toBe(true);
    expect(json.armorClass).toBe(0);
    expect("abilities" in json).toBe(false);
    expect("senses" in json).toBe(false);
  });

  it("serializes sentient objects with abilities and senses via JSON.stringify", () => {
    const sword = makeDoor({
      abilities: new PartialAbilityScores({ [Ability.CHA]: 16 }),
      senses: senses().with(Sense.DARKVISION, 60),
    });
    const json = JSON.parse(JSON.stringify(sword));
    expect(json.abilities.charisma).toBe(16);
    expect(json.senses.entries).toEqual([{ sense: Sense.DARKVISION, range: 60 }]);
  });

  it.each<[string, () => unknown]>([
    ["empty id", () => makeDoor({ id: " " })],
    ["empty name in constructor", () => makeDoor({ name: "" })],
    ["empty name in withName", () => makeDoor().withName("   ")],
    ["negative armorClass in constructor", () => makeDoor({ armorClass: -1 })],
    ["negative armorClass in withArmorClass", () => makeDoor().withArmorClass(-1)],
    ["non-integer armorClass in withArmorClass", () => makeDoor().withArmorClass(15.5)],
  ])("rejects %s", (_label, act) => {
    expect(act).toThrow(RangeError);
  });
});
