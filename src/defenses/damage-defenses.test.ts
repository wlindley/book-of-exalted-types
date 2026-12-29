import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageType, damage, damageType } from "../damage/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_DAMAGE,
  DamageDefenses,
  DefendedDamage,
  DefenseResolver,
  damageDefenses,
  hitPoints,
  objectDefenses,
} from "./index.js";

function hit(amount: number, type: DamageType = DamageType.FIRE) {
  return damage(dice().plus(amount), type).roll(sequenceRng([]));
}

describe("DamageDefenses core (Immunity, Resistance, Vulnerability)", () => {
  it("constructs frozen empty and object default singletons", () => {
    expect(damageDefenses()).toBe(damageDefenses());
    expect(damageDefenses()).toBeInstanceOf(DamageDefenses);
    expect(Object.isFrozen(damageDefenses())).toBe(true);
    expect(objectDefenses()).toBe(objectDefenses());
    expect(objectDefenses().immunities.map((entry) => entry.scope)).toEqual([DamageType.POISON, DamageType.PSYCHIC]);
  });

  it("applies Immunity to force 0 damage even when Resistance and Vulnerability also match", async () => {
    const defenses = damageDefenses()
      .withImmunity(DamageType.FIRE, { source: "Red Dragon" })
      .withResistance(ALL_DAMAGE)
      .withVulnerability(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(30), damageDefenses: defenses }, hit(25));
    expect(res.defended).toBeInstanceOf(DefendedDamage);
    expect(Object.isFrozen(res.defended)).toBe(true);
    expect(res.defended.total).toBe(0);
    expect(res.defended.totalOf(DamageType.FIRE)).toBe(0);
    expect(res.defended.components[0]).toEqual({
      type: DamageType.FIRE, raw: 25, immune: true, resisted: false, vulnerable: false, final: 0,
    });
    expect(res.next.current).toBe(30);
  });

  it("applies Resistance (floor half, non-stacking) before Vulnerability (double, non-stacking)", async () => {
    const defenses = damageDefenses()
      .withResistance(ALL_DAMAGE).withResistance(DamageType.FIRE)
      .withVulnerability([DamageType.FIRE, DamageType.COLD]).withVulnerability(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(50), damageDefenses: defenses }, hit(23));
    expect(res.defended.total).toBe(22);
    expect(res.defended.byType.get(DamageType.FIRE)).toBe(22);
    expect(res.defended.totalOf(DamageType.COLD)).toBe(0);
    expect(res.next.current).toBe(28);
  });

  it("deducts untyped DamageResult reductions across non-immune types in insertion order before Resistance", async () => {
    const defenses = damageDefenses().withImmunity(DamageType.POISON).withResistance(DamageType.FIRE);
    const pool = damage(dice().plus(10), DamageType.POISON).plus(dice().plus(15), DamageType.FIRE).minus(4).roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(30), damageDefenses: defenses }, pool);
    expect(res.defended.totalOf(DamageType.POISON)).toBe(0);
    expect(res.defended.totalOf(DamageType.FIRE)).toBe(5);
    expect(res.defended.total).toBe(5);
  });

  it("preserves other fields across builder methods and treats empty arrays as no-ops", () => {
    const base = damageDefenses().withImmunity(DamageType.POISON).withResistance(DamageType.FIRE).withVulnerability(DamageType.COLD);
    expect(base.withImmunity([])).toBe(base);
    expect(base.withResistance([])).toBe(base);
    expect(base.withVulnerability([])).toBe(base);
    expect(base.immunities).toHaveLength(1);
    expect(base.resistances).toHaveLength(1);
    expect(base.vulnerabilities).toHaveLength(1);
  });

  it("rejects duplicate scopes in an array and safe-integer overflow on Vulnerability", async () => {
    expect(() => damageDefenses().withResistance([DamageType.FIRE, DamageType.FIRE])).toThrow(RangeError);
    const defenses = damageDefenses().withVulnerability(DamageType.FIRE);
    await expect(
      new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10), damageDefenses: defenses }, hit(Math.floor(Number.MAX_SAFE_INTEGER / 2) + 1)),
    ).rejects.toThrow(RangeError);
  });

  it("supports custom damage types and serializes DamageDefenses cleanly to JSON", async () => {
    const hellfire = damageType("Hellfire");
    const defenses = new DamageDefenses({ resistances: [{ scope: hellfire, source: "Infernal Ward" }] });
    expect(JSON.parse(JSON.stringify(defenses))).toEqual({
      immunities: [], resistances: [{ scope: "hellfire", source: "Infernal Ward" }], vulnerabilities: [], adjustments: [],
    });
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(20), damageDefenses: defenses }, hit(9, hellfire));
    expect(res.defended.total).toBe(4);
  });
});
