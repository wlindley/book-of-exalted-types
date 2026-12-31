import { describe, expect, it } from "vitest";
import { Ability, PartialAbilityScores } from "../abilities/index.js";
import { DamageType } from "../damage/index.js";
import { DefenseResolver, ZeroHpRule, hitPoints, objectDefenses } from "../defenses/index.js";
import { SavingThrowProfile, savingThrow } from "../saving-throws/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import { GameObject, Sense, Size, gameObject, senses, type Damageable } from "./index.js";

describe("GameObject", () => {
  it("applies SRD defaults for inanimate objects", () => {
    const door = gameObject({ id: "  door-1 ", name: "  Oak Door ", size: Size.LARGE, armorClass: 15, hitPoints: 27 });
    expect(door).toBeInstanceOf(GameObject);
    expect(door.id).toBe("door-1");
    expect(door.name).toBe("Oak Door");
    expect(door.size).toBe(Size.LARGE);
    expect(door.armorClass).toBe(15);
    expect(door.hitPoints.max).toBe(27);
    expect(door.hitPoints.zeroHpRule).toBe(ZeroHpRule.INSTANT_DEATH);
    expect(door.damageDefenses).toBe(objectDefenses());
    expect(door.abilities).toBeUndefined();
    expect(door.senses).toBeUndefined();
    expect(door.isDestroyed).toBe(false);
    expect(Object.isFrozen(door)).toBe(true);
  });

  it("satisfies Damageable with DefenseResolver including damage threshold", async () => {
    const wall: Damageable = gameObject({
      id: "wall-1", name: "Stone Wall", size: Size.LARGE, armorClass: 17, hitPoints: 27,
      damageDefenses: objectDefenses().withDamageThreshold(15, "Stone Masonry"),
    });
    const resolver = new DefenseResolver();
    expect((await resolver.resolveDamage(wall, flatDamage(20, DamageType.POISON))).defended.total).toBe(0);
    expect((await resolver.resolveDamage(wall, flatDamage(14, DamageType.BLUDGEONING))).defended.thresholdBlocked).toBe(true);
    expect((await resolver.resolveDamage(wall, flatDamage(20, DamageType.BLUDGEONING))).next.current).toBe(7);
  });

  it("auto-fails all saving throws when abilities are absent", () => {
    const chest = gameObject({ id: "chest-1", name: "Chest", size: Size.SMALL, armorClass: 15, hitPoints: 10 });
    const test = new SavingThrowProfile(chest).d20Test(savingThrow(Ability.DEX));
    expect(test.forcedOutcome?.succeeded).toBe(false);
    expect(test.forcedOutcome?.source).toBe("No dexterity score");
  });

  it("rolls mental saves while auto-failing physical saves for sentient items", () => {
    const sword = gameObject({
      id: "sword-1", name: "Sentient Greatsword", size: Size.MEDIUM, armorClass: 19,
      hitPoints: hitPoints(18, { zeroHpRule: ZeroHpRule.INSTANT_DEATH }),
      abilities: new PartialAbilityScores({ [Ability.INT]: 17, [Ability.WIS]: 10, [Ability.CHA]: 19 }),
    });
    const profile = new SavingThrowProfile(sword);
    expect(profile.d20Test(savingThrow(Ability.STR)).forcedOutcome?.succeeded).toBe(false);
    const chaSave = profile.d20Test(savingThrow(Ability.CHA));
    expect(chaSave.forcedOutcome).toBeUndefined();
    expect(chaSave.modifiers).toEqual([{ kind: "flat", value: 4, source: Ability.CHA }]);
  });

  it("stores optional senses for sentient items", () => {
    const sword = gameObject({
      id: "sword-1", name: "Sentient Greatsword", size: Size.MEDIUM, armorClass: 19, hitPoints: 18,
      senses: senses().with(Sense.DARKVISION, 120),
    });
    expect(sword.senses?.rangeOf(Sense.DARKVISION)).toBe(120);
  });

  it("reports isDestroyed when hitPoints current reaches zero", () => {
    const broken = gameObject({
      id: "vase-1", name: "Vase", size: Size.TINY, armorClass: 13,
      hitPoints: hitPoints(2, { current: 0, zeroHpRule: ZeroHpRule.INSTANT_DEATH }),
    });
    expect(broken.isDestroyed).toBe(true);
  });

  it("updates core properties immutably while returning same instance on no-op", () => {
    const base = gameObject({ id: "door-1", name: "Oak Door", size: Size.LARGE, armorClass: 15, hitPoints: 27 });
    const renamed = base.withName("Iron Door");
    expect(renamed.name).toBe("Iron Door");
    expect(renamed.size).toBe(Size.LARGE);
    expect(base.withName("  Oak Door  ")).toBe(base);
    expect(base.withSize(Size.HUGE).size).toBe(Size.HUGE);
    expect(base.withSize(Size.LARGE)).toBe(base);
    expect(base.withArmorClass(19).armorClass).toBe(19);
    expect(base.withArmorClass(15)).toBe(base);
    expect(Object.is(base.withArmorClass(-0).armorClass, 0)).toBe(true);
  });

  it("updates HitPoints and DamageDefenses immutably while returning same instance on no-op", () => {
    const base = gameObject({ id: "door-1", name: "Oak Door", size: Size.LARGE, armorClass: 15, hitPoints: 27 });
    const hp = hitPoints(40, { zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    const defs = objectDefenses().withDamageThreshold(10);
    expect(base.withHitPoints(hp).hitPoints).toBe(hp);
    expect(base.withHitPoints(base.hitPoints)).toBe(base);
    expect(base.withDamageDefenses(defs).damageDefenses).toBe(defs);
    expect(base.withDamageDefenses(base.damageDefenses)).toBe(base);
  });

  it("sets or clears optional abilities and senses immutably", () => {
    const base = gameObject({ id: "door-1", name: "Oak Door", size: Size.LARGE, armorClass: 15, hitPoints: 27 });
    const mental = new PartialAbilityScores({ [Ability.CHA]: 16 });
    const dark = senses().with(Sense.DARKVISION, 60);
    const sentient = base.withAbilities(mental).withSenses(dark);
    expect(sentient.abilities).toBe(mental);
    expect(sentient.senses).toBe(dark);
    expect(sentient.withAbilities(mental)).toBe(sentient);
    expect(sentient.withSenses(dark)).toBe(sentient);
    expect(sentient.withoutAbilities().abilities).toBeUndefined();
    expect(sentient.withoutSenses().senses).toBeUndefined();
    expect(base.withoutAbilities()).toBe(base);
    expect(base.withoutSenses()).toBe(base);
  });

  it("serializes inanimate objects omitting absent optional fields via JSON.stringify", () => {
    const door = gameObject({ id: "door-1", name: "Oak Door", size: Size.LARGE, armorClass: -0, hitPoints: 27 });
    const json = JSON.parse(JSON.stringify(door));
    expect(json.id).toBe("door-1");
    expect(Object.is(door.armorClass, 0)).toBe(true);
    expect(json.armorClass).toBe(0);
    expect("abilities" in json).toBe(false);
    expect("senses" in json).toBe(false);
  });

  it("serializes sentient objects with abilities and senses via JSON.stringify", () => {
    const sword = gameObject({
      id: "sword-1", name: "Blackrazor", size: Size.MEDIUM, armorClass: 19, hitPoints: 18,
      abilities: new PartialAbilityScores({ [Ability.CHA]: 19 }),
      senses: senses().with(Sense.DARKVISION, 120),
    });
    const json = JSON.parse(JSON.stringify(sword));
    expect(json.abilities.charisma).toBe(19);
    expect(json.senses.entries).toEqual([{ sense: Sense.DARKVISION, range: 120 }]);
  });

  it("rejects empty id", () => {
    expect(() => gameObject({ id: " ", name: "Door", size: Size.MEDIUM, armorClass: 15, hitPoints: 18 })).toThrow(RangeError);
  });

  it("rejects empty name in constructor", () => {
    expect(() => gameObject({ id: "d1", name: "", size: Size.MEDIUM, armorClass: 15, hitPoints: 18 })).toThrow(RangeError);
  });

  it("rejects empty name in withName", () => {
    const door = gameObject({ id: "d1", name: "Door", size: Size.MEDIUM, armorClass: 15, hitPoints: 18 });
    expect(() => door.withName("   ")).toThrow(RangeError);
  });

  it("rejects negative armorClass in constructor", () => {
    expect(() => gameObject({ id: "d1", name: "Door", size: Size.MEDIUM, armorClass: -1, hitPoints: 18 })).toThrow(RangeError);
  });

  it("rejects negative armorClass in withArmorClass", () => {
    const door = gameObject({ id: "d1", name: "Door", size: Size.MEDIUM, armorClass: 15, hitPoints: 18 });
    expect(() => door.withArmorClass(-1)).toThrow(RangeError);
  });

  it("rejects non-integer armorClass in withArmorClass", () => {
    const door = gameObject({ id: "d1", name: "Door", size: Size.MEDIUM, armorClass: 15, hitPoints: 18 });
    expect(() => door.withArmorClass(15.5)).toThrow(RangeError);
  });
});
